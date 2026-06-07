package com.clearpath.backend.dto.quiz;

/**
 * Per-topic progress for a user.
 * Field names match what the frontend reads in normalizeBackendProgress:
 * topicTag, totalQuestions, maxSeen, completedRuns, bestAccuracy.
 */
public class TopicProgressResponse {
    private String topicTag;
    private int totalQuestions;
    private int maxSeen;
    private long completedRuns;
    private int bestAccuracy;

    public TopicProgressResponse() {}
    public TopicProgressResponse(String topicTag, int totalQuestions, int maxSeen, long completedRuns, int bestAccuracy) {
        this.topicTag = topicTag;
        this.totalQuestions = totalQuestions;
        this.maxSeen = maxSeen;
        this.completedRuns = completedRuns;
        this.bestAccuracy = bestAccuracy;
    }

    public String getTopicTag() { return topicTag; }
    public void setTopicTag(String topicTag) { this.topicTag = topicTag; }
    public int getTotalQuestions() { return totalQuestions; }
    public void setTotalQuestions(int totalQuestions) { this.totalQuestions = totalQuestions; }
    public int getMaxSeen() { return maxSeen; }
    public void setMaxSeen(int maxSeen) { this.maxSeen = maxSeen; }
    public long getCompletedRuns() { return completedRuns; }
    public void setCompletedRuns(long completedRuns) { this.completedRuns = completedRuns; }
    public int getBestAccuracy() { return bestAccuracy; }
    public void setBestAccuracy(int bestAccuracy) { this.bestAccuracy = bestAccuracy; }
}
