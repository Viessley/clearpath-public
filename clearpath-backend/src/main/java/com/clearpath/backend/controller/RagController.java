package com.clearpath.backend.controller;

import com.clearpath.backend.service.rag.IngestionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class RagController {

    @Autowired
    private IngestionService ingestionService;

    // POST /api/admin/ingest
    // 触发一次全量 embedding 入库（幂等，先清空再重建）
    @PostMapping("/ingest")
    public ResponseEntity<Map<String, Object>> ingest() {
        try {
            int count = ingestionService.ingestAll();
            return ResponseEntity.ok(Map.of("success", true, "chunksIngested", count));
        } catch (Exception e) {
            System.out.println("Ingestion failed: " + e.getMessage());
            return ResponseEntity.status(500).body(Map.of("success", false, "error", e.getMessage()));
        }
    }
}
