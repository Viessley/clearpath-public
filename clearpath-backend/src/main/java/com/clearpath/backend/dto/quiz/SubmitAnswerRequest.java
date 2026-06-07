package com.clearpath.backend.dto.quiz;

/** Request body for POST /api/quiz/answer */
public class SubmitAnswerRequest {
    private Long userId;
    private Long questionId;
    private String selectedOption;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getQuestionId() { return questionId; }
    public void setQuestionId(Long questionId) { this.questionId = questionId; }
    public String getSelectedOption() { return selectedOption; }
    public void setSelectedOption(String selectedOption) { this.selectedOption = selectedOption; }
}
