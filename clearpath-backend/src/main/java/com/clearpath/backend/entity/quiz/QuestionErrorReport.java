package com.clearpath.backend.entity.quiz;

import jakarta.persistence.*;

import java.time.OffsetDateTime;

/**
 * A user-submitted "this question looks wrong" flag.
 * Reviewed manually; powers the question-bank recheck loop.
 */
@Entity
@Table(name = "question_error_reports")
public class QuestionErrorReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "question_id", nullable = false)
    private Long questionId;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "note")
    private String note;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    public Long getId() { return id; }
    public Long getQuestionId() { return questionId; }
    public void setQuestionId(Long questionId) { this.questionId = questionId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
