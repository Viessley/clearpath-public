package com.clearpath.backend.dto.quiz;

/** Request body for POST /api/quiz/see-answer */
public class SeeAnswerRequest {
    private Long userId;
    private Long questionId;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getQuestionId() { return questionId; }
    public void setQuestionId(Long questionId) { this.questionId = questionId; }
}
