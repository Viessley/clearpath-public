package com.clearpath.backend.service.rag;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class EmbeddingService {

    @Value("${voyage.api.key}")
    private String apiKey;

    private static final String VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";
    private static final String MODEL = "voyage-3";
    private static final int BATCH_SIZE = 100; // Voyage-3 supports up to 128 per call

    // Single text — used for query-time embedding
    public List<Double> embedQuery(String text) throws Exception {
        return callVoyage(List.of(text), "query").get(0);
    }

    // Batch — used for ingestion
    public List<List<Double>> embedDocuments(List<String> texts) throws Exception {
        List<List<Double>> all = new ArrayList<>();
        for (int i = 0; i < texts.size(); i += BATCH_SIZE) {
            List<String> batch = texts.subList(i, Math.min(i + BATCH_SIZE, texts.size()));
            all.addAll(callVoyage(batch, "document"));
        }
        return all;
    }

    // "[0.1,-0.2,0.3,...]" format for pgvector CAST
    public String toVectorString(List<Double> embedding) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < embedding.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(embedding.get(i));
        }
        sb.append("]");
        return sb.toString();
    }

    private List<List<Double>> callVoyage(List<String> texts, String inputType) throws Exception {
        ObjectMapper mapper = new ObjectMapper();

        String requestBody = mapper.writeValueAsString(Map.of(
                "model", MODEL,
                "input", texts,
                "input_type", inputType
        ));

        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(VOYAGE_URL))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(requestBody))
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

        if (response.statusCode() != 200) {
            throw new RuntimeException("Voyage API error " + response.statusCode() + ": " + response.body());
        }

        JsonNode dataNode = mapper.readTree(response.body()).path("data");
        List<List<Double>> results = new ArrayList<>();
        for (JsonNode item : dataNode) {
            List<Double> vec = new ArrayList<>();
            for (JsonNode val : item.path("embedding")) {
                vec.add(val.asDouble());
            }
            results.add(vec);
        }
        return results;
    }
}
