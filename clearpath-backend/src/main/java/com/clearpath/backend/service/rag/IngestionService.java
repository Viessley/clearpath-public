package com.clearpath.backend.service.rag;

import com.clearpath.backend.entity.KnowledgeBase;
import com.clearpath.backend.repository.KnowledgeBaseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.util.ArrayList;
import java.util.List;

@Service
public class IngestionService {

    @Autowired
    @Qualifier("primaryDataSource")
    private DataSource dataSource;

    @Autowired
    private KnowledgeBaseRepository knowledgeBaseRepository;

    @Autowired
    private EmbeddingService embeddingService;

    public int ingestAll() throws Exception {
        List<KnowledgeBase> entries = knowledgeBaseRepository.findAll();
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        int count = 0;

        jdbc.execute("DELETE FROM knowledge_chunks");

        for (KnowledgeBase kb : entries) {
            List<String[]> chunks = createChunks(kb);
            for (String[] chunk : chunks) {
                String content = chunk[0];
                String label = chunk[1];

                List<Double> embedding = embeddingService.embedDocument(content);
                String vectorStr = embeddingService.toVectorString(embedding);

                jdbc.update(
                        "INSERT INTO knowledge_chunks (knowledge_base_id, content, embedding, source_label, source_url, topic) " +
                        "VALUES (?, ?, CAST(? AS vector(1024)), ?, ?, ?)",
                        kb.getId(), content, vectorStr, label, kb.getSourceUrl(), kb.getTopic()
                );
                count++;
                Thread.sleep(150); // Voyage rate limit safety
            }
        }
        return count;
    }

    // Each KB entry → up to 3 chunks: core info, steps, tips
    private List<String[]> createChunks(KnowledgeBase kb) {
        List<String[]> chunks = new ArrayList<>();
        String prefix = kb.getTopic() + " > " + kb.getSubtopic() + " — ";

        String core = join(prefix, kb.getSummary(), kb.getOfficialRule(), kb.getSourceQuote());
        if (!core.isBlank()) chunks.add(new String[]{core, "core"});

        String steps = join(prefix, kb.getSteps(), kb.getDocuments());
        if (!steps.isBlank()) chunks.add(new String[]{steps, "steps"});

        String tips = join(prefix, kb.getTips(), kb.getFees(), kb.getOverview());
        if (!tips.isBlank()) chunks.add(new String[]{tips, "tips"});

        return chunks;
    }

    private String join(String prefix, String... parts) {
        StringBuilder sb = new StringBuilder(prefix);
        for (String part : parts) {
            if (part != null && !part.isBlank()) {
                sb.append(part.trim()).append(" ");
            }
        }
        return sb.toString().trim().equals(prefix.trim()) ? "" : sb.toString().trim();
    }
}
