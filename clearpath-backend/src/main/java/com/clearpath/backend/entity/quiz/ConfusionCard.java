package com.clearpath.backend.entity.quiz;

import jakarta.persistence.*;

/**
 * One pre-written, grounded contrast card per confusion cluster (19 rows).
 * This is the text the Haiku tutor reads out — it is authored + Wesley-reviewed,
 * never generated at runtime. The tutor may ONLY restate what is in here.
 *
 * Read-only domain type. The jsonb columns (the_facts, sources) are NEVER loaded
 * through this entity — TutorService fetches them via a native projection that
 * casts jsonb::text (see ConfusionCardRepository), which sidesteps all Hibernate
 * jsonb type-handling. These fields exist only so the entity maps the full table.
 */
@Entity
@Table(name = "confusion_cards")
public class ConfusionCard {

    @Id
    @Column(name = "confusion_key")
    private String confusionKey;

    @Column(name = "title", columnDefinition = "TEXT")
    private String title;

    @Column(name = "learners_confuse", columnDefinition = "TEXT")
    private String learnersConfuse;

    @Column(name = "the_facts", columnDefinition = "jsonb")
    private String theFacts;

    @Column(name = "why", columnDefinition = "TEXT")
    private String why;

    @Column(name = "newcomer")
    private Boolean newcomer;

    @Column(name = "newcomer_note", columnDefinition = "TEXT")
    private String newcomerNote;

    @Column(name = "sources", columnDefinition = "jsonb")
    private String sources;

    // Getters and Setters
    public String getConfusionKey() { return confusionKey; }
    public void setConfusionKey(String confusionKey) { this.confusionKey = confusionKey; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getLearnersConfuse() { return learnersConfuse; }
    public void setLearnersConfuse(String learnersConfuse) { this.learnersConfuse = learnersConfuse; }
    public String getTheFacts() { return theFacts; }
    public void setTheFacts(String theFacts) { this.theFacts = theFacts; }
    public String getWhy() { return why; }
    public void setWhy(String why) { this.why = why; }
    public Boolean getNewcomer() { return newcomer; }
    public void setNewcomer(Boolean newcomer) { this.newcomer = newcomer; }
    public String getNewcomerNote() { return newcomerNote; }
    public void setNewcomerNote(String newcomerNote) { this.newcomerNote = newcomerNote; }
    public String getSources() { return sources; }
    public void setSources(String sources) { this.sources = sources; }
}
