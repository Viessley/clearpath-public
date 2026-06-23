package com.clearpath.backend.dto.quiz;

import com.clearpath.backend.entity.quiz.QuizQuestion;

/**
 * Response for GET /api/quiz/questions. Mirrors the entity fields the frontend
 * consumes (see snapQ in QuizPage / quizStats) without exposing the JPA entity.
 * Field names are kept identical to preserve the client contract.
 */
public class QuizQuestionResponse {
    private Long id;
    private String type;
    private String question;
    private String optionA;
    private String optionB;
    private String optionC;
    private String optionD;
    private String correctOption;
    private String officialRule;
    private String plainExplanation;
    private Integer difficulty;
    private String imageUrl;
    private String handbookChapter;
    private String topicTag;
    private String contentTag;
    private Integer mtoPage;
    private String mtoQuote;
    private String confusionKey;

    public static QuizQuestionResponse from(QuizQuestion q) {
        QuizQuestionResponse r = new QuizQuestionResponse();
        r.id = q.getId();
        r.type = q.getType();
        r.question = q.getQuestion();
        r.optionA = q.getOptionA();
        r.optionB = q.getOptionB();
        r.optionC = q.getOptionC();
        r.optionD = q.getOptionD();
        r.correctOption = q.getCorrectOption();
        r.officialRule = q.getOfficialRule();
        r.plainExplanation = q.getPlainExplanation();
        r.difficulty = q.getDifficulty();
        r.imageUrl = q.getImageUrl();
        r.handbookChapter = q.getHandbookChapter();
        r.topicTag = q.getTopicTag();
        r.contentTag = q.getContentTag();
        r.mtoPage = q.getMtoPage();
        r.mtoQuote = q.getMtoQuote();
        r.confusionKey = q.getConfusionKey();
        return r;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getQuestion() { return question; }
    public void setQuestion(String question) { this.question = question; }
    public String getOptionA() { return optionA; }
    public void setOptionA(String optionA) { this.optionA = optionA; }
    public String getOptionB() { return optionB; }
    public void setOptionB(String optionB) { this.optionB = optionB; }
    public String getOptionC() { return optionC; }
    public void setOptionC(String optionC) { this.optionC = optionC; }
    public String getOptionD() { return optionD; }
    public void setOptionD(String optionD) { this.optionD = optionD; }
    public String getCorrectOption() { return correctOption; }
    public void setCorrectOption(String correctOption) { this.correctOption = correctOption; }
    public String getOfficialRule() { return officialRule; }
    public void setOfficialRule(String officialRule) { this.officialRule = officialRule; }
    public String getPlainExplanation() { return plainExplanation; }
    public void setPlainExplanation(String plainExplanation) { this.plainExplanation = plainExplanation; }
    public Integer getDifficulty() { return difficulty; }
    public void setDifficulty(Integer difficulty) { this.difficulty = difficulty; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getHandbookChapter() { return handbookChapter; }
    public void setHandbookChapter(String handbookChapter) { this.handbookChapter = handbookChapter; }
    public String getTopicTag() { return topicTag; }
    public void setTopicTag(String topicTag) { this.topicTag = topicTag; }
    public String getContentTag() { return contentTag; }
    public void setContentTag(String contentTag) { this.contentTag = contentTag; }
    public Integer getMtoPage() { return mtoPage; }
    public void setMtoPage(Integer mtoPage) { this.mtoPage = mtoPage; }
    public String getMtoQuote() { return mtoQuote; }
    public void setMtoQuote(String mtoQuote) { this.mtoQuote = mtoQuote; }
    public String getConfusionKey() { return confusionKey; }
    public void setConfusionKey(String confusionKey) { this.confusionKey = confusionKey; }
}
