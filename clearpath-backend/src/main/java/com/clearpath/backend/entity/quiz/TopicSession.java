package com.clearpath.backend.entity.quiz;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "topic_sessions")
public class TopicSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "topic_tag")
    private String topicTag;

    @Column(name = "questions_seen")
    private Integer questionsSeen;

    @Column(name = "questions_total")
    private Integer questionsTotal;

    @Column(name = "correct_count")
    private Integer correctCount;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getTopicTag() { return topicTag; }
    public void setTopicTag(String topicTag) { this.topicTag = topicTag; }
    public Integer getQuestionsSeen() { return questionsSeen; }
    public void setQuestionsSeen(Integer questionsSeen) { this.questionsSeen = questionsSeen; }
    public Integer getQuestionsTotal() { return questionsTotal; }
    public void setQuestionsTotal(Integer questionsTotal) { this.questionsTotal = questionsTotal; }
    public Integer getCorrectCount() { return correctCount; }
    public void setCorrectCount(Integer correctCount) { this.correctCount = correctCount; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
