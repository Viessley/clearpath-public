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

    public List<Double> embedDocument(String text) throws Exception {
        return callVoyage(text, "document");
    }

    public List<Double> embedQuery(String text) throws Exception {
        return callVoyage(text, "query");
    }

    // Converts [0.1, -0.2, 0.3, ...] to "[0.1,-0.2,0.3,...]" for pgvector CAST
    public String toVectorString(List<Double> embedding) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < embedding.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(embedding.get(i));
        }
        sb.append("]");
        return sb.toString();
    }

    private List<Double> callVoyage(String text, String inputType) throws Exception {
        ObjectMapper mapper = new ObjectMapper();

        String requestBody = mapper.writeValueAsString(Map.of(
                "model", MODEL,
                "input", List.of(text),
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

        JsonNode root = mapper.readTree(response.body());
        JsonNode embeddingNode = root.path("data").path(0).path("embedding");

        List<Double> result = new ArrayList<>();
        for (JsonNode val : embeddingNode) {
            result.add(val.asDouble());
        }
        return result;
    }
}
