package com.clearpath.backend.dto.quiz;

/** Response for POST /api/quiz/answer */
public class AnswerResponse {
    private boolean correct;

    public AnswerResponse() {}
    public AnswerResponse(boolean correct) { this.correct = correct; }

    public boolean isCorrect() { return correct; }
    public void setCorrect(boolean correct) { this.correct = correct; }
}
