package com.clearpath.backend.repository.quiz;

import com.clearpath.backend.entity.quiz.ConfusionCard;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ConfusionCardRepository extends JpaRepository<ConfusionCard, String> {

    /**
     * Read-only fetch of the grounded contrast cards for the given clusters.
     *
     * Native query with jsonb::text casts so the_facts/sources come back as raw
     * JSON strings (parsed with Jackson in TutorService) — this avoids every
     * Hibernate jsonb type-handling pitfall. Aliases are double-quoted to keep
     * camelCase so Spring Data's interface-projection mapping matches the getters.
     */
    @Query(value = """
            SELECT confusion_key      AS "confusionKey",
                   title              AS "title",
                   learners_confuse   AS "learnersConfuse",
                   the_facts::text    AS "theFacts",
                   why                AS "why",
                   newcomer           AS "newcomer",
                   newcomer_note      AS "newcomerNote",
                   sources::text      AS "sources"
            FROM confusion_cards
            WHERE confusion_key IN (:keys)
            """, nativeQuery = true)
    List<ConfusionCardView> findViewsByKeys(@Param("keys") List<String> keys);

    /** Interface projection — read-only view backed by the native query above. */
    interface ConfusionCardView {
        String getConfusionKey();
        String getTitle();
        String getLearnersConfuse();
        String getTheFacts();
        String getWhy();
        Boolean getNewcomer();
        String getNewcomerNote();
        String getSources();
    }
}
