package com.clearpath.backend.controller.phase1;

import com.clearpath.backend.dto.phase1.AiChatRequest;
import com.clearpath.backend.dto.phase1.AiChatResponse;
import com.clearpath.backend.service.phase1.AIService;
import com.clearpath.backend.service.phase1.DecisionTreeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/drivers-license")
public class DriversLicenseController {

    @Autowired
    private DecisionTreeService decisionTreeService;

    @Autowired
    private AIService aiService;

    @GetMapping("/start")
    public Map<String, Object> start() {
        return decisionTreeService.getQuestion("P1Q1");
    }

    @GetMapping("/answer")
    public Map<String, Object> answer(@RequestParam String questionId,
                                      @RequestParam String value) {
        return decisionTreeService.handleAnswer(questionId, value);
    }

    @PostMapping("/ai/chat")
    public AiChatResponse aiChat(@RequestBody AiChatRequest request) {
        String aiResponse = aiService.chat(
                request.getSession(), request.getUserMessage(),
                request.getStuckAt(), request.getSystemHint());
        return new AiChatResponse("AI_RESPONSE", aiResponse);
    }
}