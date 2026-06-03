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

        // Step 1: 收集所有 chunks
        List<Long>   kbIds    = new ArrayList<>();
        List<String> contents = new ArrayList<>();
        List<String> labels   = new ArrayList<>();
        List<String> urls     = new ArrayList<>();
        List<String> topics   = new ArrayList<>();

        for (KnowledgeBase kb : entries) {
            for (String[] chunk : createChunks(kb)) {
                kbIds.add(kb.getId());
                contents.add(chunk[0]);
                labels.add(chunk[1]);
                urls.add(kb.getSourceUrl());
                topics.add(kb.getTopic());
            }
        }

        if (contents.isEmpty()) return 0;

        // Step 2: 批量 embed（100条/次，约2次API调用）
        List<List<Double>> embeddings = embeddingService.embedDocuments(contents);

        // Step 3: 清空旧数据，批量写入
        jdbc.execute("DELETE FROM knowledge_chunks");

        for (int i = 0; i < contents.size(); i++) {
            String vectorStr = embeddingService.toVectorString(embeddings.get(i));
            jdbc.update(
                "INSERT INTO knowledge_chunks (knowledge_base_id, content, embedding, source_label, source_url, topic) " +
                "VALUES (?, ?, CAST(? AS vector(1024)), ?, ?, ?)",
                kbIds.get(i), contents.get(i), vectorStr, labels.get(i), urls.get(i), topics.get(i)
            );
        }

        return contents.size();
    }

    // 每条 KB entry 切成最多3个 chunk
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
        String result = sb.toString().trim();
        return result.equals(prefix.trim()) ? "" : result;
    }
}
