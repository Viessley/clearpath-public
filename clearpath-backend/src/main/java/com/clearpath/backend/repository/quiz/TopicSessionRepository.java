package com.clearpath.backend.repository.quiz;

import com.clearpath.backend.entity.quiz.TopicSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TopicSessionRepository extends JpaRepository<TopicSession, Long> {

    List<TopicSession> findByUserId(Long userId);

    @Query("SELECT s FROM TopicSession s WHERE s.userId = :userId AND s.topicTag = :topicTag ORDER BY s.createdAt DESC")
    List<TopicSession> findByUserIdAndTopicTag(@Param("userId") Long userId, @Param("topicTag") String topicTag);
}
