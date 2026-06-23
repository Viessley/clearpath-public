package com.clearpath.backend.controller.quiz;

import com.clearpath.backend.dto.common.MessageResponse;
import com.clearpath.backend.dto.quiz.AnswerResponse;
import com.clearpath.backend.dto.quiz.ProgressResponse;
import com.clearpath.backend.dto.quiz.QuizQuestionResponse;
import com.clearpath.backend.dto.quiz.SaveTopicSessionRequest;
import com.clearpath.backend.dto.quiz.SeeAnswerRequest;
import com.clearpath.backend.dto.quiz.SubmitAnswerRequest;
import com.clearpath.backend.dto.quiz.TopicProgressResponse;
import com.clearpath.backend.dto.quiz.TutorResponse;
import com.clearpath.backend.service.quiz.QuizService;
import com.clearpath.backend.service.quiz.TutorService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/quiz")
public class QuizController {

    @Autowired
    private QuizService quizService;

    @Autowired
    private TutorService tutorService;

    // Get questions — type: "road_rule" | "road_sign" | null (both); topicTag filters by topic_tag column
    @GetMapping("/questions")
    public List<QuizQuestionResponse> getQuestions(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String topicTag,
            @RequestParam(defaultValue = "10") int limit) {
        return quizService.getQuestions(userId, type, topicTag, limit).stream()
                .map(QuizQuestionResponse::from)
                .toList();
    }

    // Curated mock G1 set — 40 questions, signs first (positions 1-20), rules after
    @GetMapping("/mock-set/{setNo}")
    public List<QuizQuestionResponse> getMockSet(@PathVariable int setNo) {
        return quizService.getMockSet(setNo).stream()
                .map(QuizQuestionResponse::from)
                .toList();
    }

    // Available mock sets — { setNo: questionCount }
    @GetMapping("/mock-sets")
    public Map<Integer, Integer> getMockSets() {
        return quizService.getMockSetCounts();
    }

    // User flags a question as possibly wrong — body: { questionId, userId?, note? }
    @PostMapping("/report-error")
    public MessageResponse reportError(@RequestBody Map<String, Object> body) {
        Long questionId = toLong(body.get("questionId"));
        Long userId = toLong(body.get("userId"));
        String note = body.get("note") == null ? null : body.get("note").toString();
        quizService.reportQuestionError(questionId, userId, note);
        return new MessageResponse("reported");
    }

    // Robustly coerce a JSON value to Long — Jackson may hand us an Integer/Long/Double
    // (e.g. 123.0) depending on the payload, so toString()+Long.valueOf alone can 500.
    private static Long toLong(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.longValue();
        try { return (long) Double.parseDouble(v.toString().trim()); }
        catch (NumberFormatException e) { return null; }
    }

    // Submit answer
    @PostMapping("/answer")
    public AnswerResponse submitAnswer(@RequestBody SubmitAnswerRequest request) {
        boolean correct = quizService.submitAnswer(
                request.getUserId(), request.getQuestionId(), request.getSelectedOption());
        return new AnswerResponse(correct);
    }

    // See answer without answering
    @PostMapping("/see-answer")
    public MessageResponse seeAnswer(@RequestBody SeeAnswerRequest request) {
        quizService.seeAnswer(request.getUserId(), request.getQuestionId());
        return new MessageResponse("recorded");
    }

    // Get user progress
    @GetMapping("/progress")
    public ProgressResponse getProgress(@RequestParam Long userId) {
        return new ProgressResponse(quizService.getMasteredCount(userId), quizService.getTotalCount());
    }

    // Save a topic study session
    @PostMapping("/topic-session")
    public MessageResponse saveTopicSession(@RequestBody SaveTopicSessionRequest request) {
        quizService.saveTopicSession(
                request.getUserId(), request.getTopicTag(),
                request.getQuestionsSeen(), request.getQuestionsTotal(), request.getCorrectCount());
        return new MessageResponse("saved");
    }

    // Get per-topic progress for a user
    @GetMapping("/topic-progress")
    public List<TopicProgressResponse> getTopicProgress(@RequestParam Long userId) {
        return quizService.getTopicProgress(userId);
    }

    // Live count of core questions per topic tag — { topicTag: count }
    @GetMapping("/topic-counts")
    public Map<String, Integer> getTopicCounts() {
        return quizService.getTopicCounts();
    }

    // AI diagnostic tutor — deterministic detection + grounded cards + Haiku narration.
    // Returns both the computed diagnosis (clusters/topicSignals) and the human narration.
    @GetMapping("/tutor")
    public TutorResponse getTutor(@RequestParam(required = false) Long userId) {
        return tutorService.buildTutor(userId);
    }

    // Soft spacing entry — how many questions are worth a quick review right now.
    @GetMapping("/review-due")
    public Map<String, Integer> getReviewDue(@RequestParam(required = false) Long userId) {
        return Map.of("dueCount", tutorService.reviewDueCount(userId));
    }

    // Grounded contrast cards by confusion_key (comma-separated) — guest tutor
    // mirror + hypercorrection hint. Detection runs client-side; this serves text only.
    @GetMapping("/confusion-cards")
    public List<TutorResponse.Card> getConfusionCards(@RequestParam(required = false) String keys) {
        if (keys == null || keys.isBlank()) return List.of();
        List<String> keyList = java.util.Arrays.stream(keys.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).distinct().toList();
        return tutorService.cards(keyList);
    }
}