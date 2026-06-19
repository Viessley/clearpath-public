package com.clearpath.backend.repository.quiz;

import com.clearpath.backend.entity.quiz.QuizQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuizQuestionRepository extends JpaRepository<QuizQuestion, Long> {

    List<QuizQuestion> findByType(String type);

    // Practice pools only serve questions backed by an official handbook quote.
    // Curated mock sets (findMockSet) stay complete — the debrief degrades
    // gracefully for the few quote-less questions they contain.
    @Query("SELECT q FROM QuizQuestion q WHERE q.mtoQuote IS NOT NULL AND TRIM(q.mtoQuote) <> '' ORDER BY RANDOM()")
    List<QuizQuestion> findRandom();

    // The masterable universe = the same quote-backed pool practice actually serves.
    // Progress is measured against this, not the full table (quote-less questions are
    // never served, so counting them in the denominator caps progress below 100%).
    @Query("SELECT count(q) FROM QuizQuestion q WHERE q.mtoQuote IS NOT NULL AND TRIM(q.mtoQuote) <> ''")
    long countServable();

    @Query("SELECT q FROM QuizQuestion q WHERE q.type = :type AND q.mtoQuote IS NOT NULL AND TRIM(q.mtoQuote) <> '' ORDER BY RANDOM()")
    List<QuizQuestion> findRandomByType(@Param("type") String type);

    @Query("SELECT q FROM QuizQuestion q WHERE q.topicTag = :topicTag AND q.contentTag = 'core' AND q.mtoQuote IS NOT NULL AND TRIM(q.mtoQuote) <> '' ORDER BY RANDOM()")
    List<QuizQuestion> findRandomByTopicTag(@Param("topicTag") String topicTag);

    @Query("SELECT q.topicTag, COUNT(q) FROM QuizQuestion q WHERE q.contentTag = 'core' AND q.topicTag IS NOT NULL AND q.mtoQuote IS NOT NULL AND TRIM(q.mtoQuote) <> '' GROUP BY q.topicTag")
    List<Object[]> countCoreByTopicTag();

    @Query(value = "SELECT q.* FROM quiz_questions q JOIN mock_set_questions m ON m.question_id = q.id " +
            "WHERE m.set_no = :setNo ORDER BY m.position", nativeQuery = true)
    List<QuizQuestion> findMockSet(@Param("setNo") int setNo);

    @Query(value = "SELECT set_no, COUNT(*) FROM mock_set_questions GROUP BY set_no ORDER BY set_no", nativeQuery = true)
    List<Object[]> countMockSets();
}