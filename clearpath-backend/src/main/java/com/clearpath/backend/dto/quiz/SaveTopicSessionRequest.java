package com.clearpath.backend.dto.quiz;

/** Request body for POST /api/quiz/topic-session */
public class SaveTopicSessionRequest {
    private Long userId;
    private String topicTag;
    private int questionsSeen;
    private int questionsTotal;
    private int correctCount;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getTopicTag() { return topicTag; }
    public void setTopicTag(String topicTag) { this.topicTag = topicTag; }
    public int getQuestionsSeen() { return questionsSeen; }
    public void setQuestionsSeen(int questionsSeen) { this.questionsSeen = questionsSeen; }
    public int getQuestionsTotal() { return questionsTotal; }
    public void setQuestionsTotal(int questionsTotal) { this.questionsTotal = questionsTotal; }
    public int getCorrectCount() { return correctCount; }
    public void setCorrectCount(int correctCount) { this.correctCount = correctCount; }
}
