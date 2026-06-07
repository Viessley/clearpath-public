package com.clearpath.backend.dto.quiz;

/** Response for GET /api/quiz/progress */
public class ProgressResponse {
    private long mastered;
    private long total;

    public ProgressResponse() {}
    public ProgressResponse(long mastered, long total) {
        this.mastered = mastered;
        this.total = total;
    }

    public long getMastered() { return mastered; }
    public void setMastered(long mastered) { this.mastered = mastered; }
    public long getTotal() { return total; }
    public void setTotal(long total) { this.total = total; }
}
