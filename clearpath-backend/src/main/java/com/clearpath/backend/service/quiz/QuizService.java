package com.clearpath.backend.service.quiz;

import com.clearpath.backend.dto.quiz.TopicProgressResponse;
import com.clearpath.backend.entity.quiz.QuizQuestion;
import com.clearpath.backend.entity.quiz.TopicSession;
import com.clearpath.backend.entity.quiz.UserQuizRecord;
import com.clearpath.backend.repository.quiz.QuizQuestionRepository;
import com.clearpath.backend.repository.quiz.TopicSessionRepository;
import com.clearpath.backend.repository.quiz.UserQuizRecordRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;

@Service
public class QuizService {

    @Autowired
    private QuizQuestionRepository questionRepository;

    @Autowired
    private UserQuizRecordRepository recordRepository;

    @Autowired
    private TopicSessionRepository topicSessionRepository;

    @Autowired
    private com.clearpath.backend.repository.quiz.QuestionErrorReportRepository errorReportRepository;

    // ── Option shuffling ──────────────────────────────────────────────────────
    // The authored bank is heavily biased (B+C hold ~80% of correct answers), so
    // a test-savvy guesser beats the odds. Options are shuffled with a
    // DETERMINISTIC per-question permutation: every serve of a question shows
    // the same order, and submitAnswer derives the same permutation to grade
    // the submitted letter — nothing is ever written back to the bank.

    private static final String[] LETTERS = {"a", "b", "c", "d"};

    private List<Integer> permutationFor(long questionId) {
        List<Integer> idx = new ArrayList<>(List.of(0, 1, 2, 3));
        Collections.shuffle(idx, new Random(questionId * 31L + 17L));
        return idx;
    }

    // The letter the correct answer appears under AFTER shuffling
    private String shuffledCorrectLetter(QuizQuestion q) {
        int orig = "abcd".indexOf(q.getCorrectOption().toLowerCase().trim());
        if (orig < 0) return q.getCorrectOption();
        return LETTERS[permutationFor(q.getId()).indexOf(orig)];
    }

    // Detached copy with options re-ordered — never mutate the managed entity
    private QuizQuestion shuffleOptions(QuizQuestion q) {
        List<Integer> perm = permutationFor(q.getId());
        String[] opts = {q.getOptionA(), q.getOptionB(), q.getOptionC(), q.getOptionD()};
        QuizQuestion c = new QuizQuestion();
        c.setId(q.getId());
        c.setType(q.getType());
        c.setQuestion(q.getQuestion());
        c.setOptionA(opts[perm.get(0)]);
        c.setOptionB(opts[perm.get(1)]);
        c.setOptionC(opts[perm.get(2)]);
        c.setOptionD(opts[perm.get(3)]);
        c.setCorrectOption(shuffledCorrectLetter(q));
        c.setOfficialRule(q.getOfficialRule());
        c.setPlainExplanation(q.getPlainExplanation());
        c.setDifficulty(q.getDifficulty());
        c.setImageUrl(q.getImageUrl());
        c.setHandbookChapter(q.getHandbookChapter());
        c.setCreatedAt(q.getCreatedAt());
        c.setTopicTag(q.getTopicTag());
        c.setContentTag(q.getContentTag());
        c.setMtoPage(q.getMtoPage());
        c.setMtoQuote(q.getMtoQuote());
        c.setConfusionKey(q.getConfusionKey());
        return c;
    }

    // Fetch questions — spaced repetition for logged-in users, random for guests
    public List<QuizQuestion> getQuestions(Long userId, String type, String topicTag, int limit) {
        if (userId == null) {
            // Guest — return random questions
            List<QuizQuestion> all;
            if (topicTag != null) {
                all = questionRepository.findRandomByTopicTag(topicTag);
            } else if (type != null) {
                all = questionRepository.findRandomByType(type);
            } else {
                all = questionRepository.findRandom();
            }
            return all.stream().limit(limit).map(this::shuffleOptions).toList();
        }

        // Logged-in — fetch questions due for review first,
        // but only those matching the requested topic/type, so every
        // topic drill serves its own questions (not one global due list).
        List<UserQuizRecord> due = recordRepository.findDueForReview(userId, LocalDateTime.now());

        List<Long> dueIds = due.stream().map(UserQuizRecord::getQuestionId).toList();
        List<QuizQuestion> dueQuestions = dueIds.isEmpty()
                ? new ArrayList<>()
                : questionRepository.findAllById(dueIds).stream()
                        .filter(q -> topicTag == null || topicTag.equals(q.getTopicTag()))
                        .filter(q -> type == null || type.equals(q.getType()))
                        .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        java.util.Collections.shuffle(dueQuestions);

        // Top up with random questions if not enough due questions
        if (dueQuestions.size() < limit) {
            List<QuizQuestion> random;
            if (topicTag != null) {
                random = questionRepository.findRandomByTopicTag(topicTag);
            } else if (type != null) {
                random = questionRepository.findRandomByType(type);
            } else {
                random = questionRepository.findRandom();
            }
            random.stream()
                    .filter(q -> !dueIds.contains(q.getId()))
                    .limit(limit - dueQuestions.size())
                    .forEach(dueQuestions::add);
        }

        return dueQuestions.stream().limit(limit).map(this::shuffleOptions).toList();
    }

    // Submit answer
    public boolean submitAnswer(Long userId, Long questionId, String selectedOption) {
        QuizQuestion question = questionRepository.findById(questionId).orElse(null);
        if (question == null) return false;

        // Grade against the SHUFFLED letter — the client only ever saw shuffled options
        boolean correct = shuffledCorrectLetter(question).equals(selectedOption);

        if (userId != null) {
            saveRecord(userId, questionId, correct, false);
        }

        return correct;
    }

    // User viewed the answer without answering
    public void seeAnswer(Long userId, Long questionId) {
        if (userId != null) {
            saveRecord(userId, questionId, false, true);
        }
    }

    private void saveRecord(Long userId, Long questionId, boolean correct, boolean sawAnswer) {
        Optional<UserQuizRecord> existing = recordRepository.findByUserIdAndQuestionId(userId, questionId);

        UserQuizRecord record = existing.orElse(new UserQuizRecord());
        record.setUserId(userId);
        record.setQuestionId(questionId);
        record.setLastSeenAt(LocalDateTime.now());

        if (sawAnswer) {
            // Saw answer — review again in 4 hours
            record.setSeenAnswerCount((record.getSeenAnswerCount() == null ? 0 : record.getSeenAnswerCount()) + 1);
            record.setNextReviewAt(LocalDateTime.now().plusHours(4));
        } else if (correct) {
            // Correct — spaced repetition interval increases with each correct answer
            int count = (record.getCorrectCount() == null ? 0 : record.getCorrectCount()) + 1;
            record.setCorrectCount(count);
            record.setNextReviewAt(switch (count) {
                case 1 -> LocalDateTime.now().plusDays(1);
                case 2 -> LocalDateTime.now().plusDays(3);
                default -> LocalDateTime.now().plusDays(7);
            });
        } else {
            // Wrong — review again in 1 hour
            record.setWrongCount((record.getWrongCount() == null ? 0 : record.getWrongCount()) + 1);
            record.setNextReviewAt(LocalDateTime.now().plusHours(1));
        }

        recordRepository.save(record);
    }

    // Progress tracking
    public long getMasteredCount(Long userId) {
        return recordRepository.countMastered(userId);
    }

    public long getTotalCount() {
        // Only the quote-backed pool is servable/masterable — match the denominator to it
        // so progress can actually reach 100%.
        return questionRepository.countServable();
    }

    // ── Error reports ─────────────────────────────────────────────────────────

    // User flagged a question as possibly wrong; reviewed manually.
    public void reportQuestionError(Long questionId, Long userId, String note) {
        if (questionId == null || !questionRepository.existsById(questionId)) return;
        com.clearpath.backend.entity.quiz.QuestionErrorReport report =
                new com.clearpath.backend.entity.quiz.QuestionErrorReport();
        report.setQuestionId(questionId);
        report.setUserId(userId);
        report.setNote(note != null && note.length() > 500 ? note.substring(0, 500) : note);
        errorReportRepository.save(report);
    }

    // ── Mock test sets ────────────────────────────────────────────────────────

    // Curated mock G1 sets: 40 questions each (20 signs + 20 rules), positions fixed in mock_set_questions
    public List<QuizQuestion> getMockSet(int setNo) {
        return questionRepository.findMockSet(setNo).stream().map(this::shuffleOptions).toList();
    }

    // { setNo: questionCount } — drives the set picker
    public Map<Integer, Integer> getMockSetCounts() {
        Map<Integer, Integer> counts = new HashMap<>();
        for (Object[] row : questionRepository.countMockSets()) {
            counts.put(((Number) row[0]).intValue(), ((Number) row[1]).intValue());
        }
        return counts;
    }

    // ── Topic Sessions ────────────────────────────────────────────────────────

    public void saveTopicSession(Long userId, String topicTag, int questionsSeen, int questionsTotal, int correctCount) {
        TopicSession session = new TopicSession();
        session.setUserId(userId);
        session.setTopicTag(topicTag);
        session.setQuestionsSeen(questionsSeen);
        session.setQuestionsTotal(questionsTotal);
        session.setCorrectCount(correctCount);
        session.setCreatedAt(LocalDateTime.now());
        topicSessionRepository.save(session);
    }

    // Live count of core questions per topic tag — { topicTag: count }
    // Drives the StudyMode card badges so they track the DB, not a hardcoded map.
    public Map<String, Integer> getTopicCounts() {
        List<Object[]> totals = questionRepository.countCoreByTopicTag();
        Map<String, Integer> counts = new HashMap<>();
        for (Object[] row : totals) {
            counts.put((String) row[0], ((Number) row[1]).intValue());
        }
        return counts;
    }

    // Returns per-topic progress for a user:
    // { topicTag, totalQuestions, maxSeen, completedRuns, bestAccuracy }
    public List<TopicProgressResponse> getTopicProgress(Long userId) {
        List<TopicSession> sessions = topicSessionRepository.findByUserId(userId);

        // Group by topicTag
        Map<String, List<TopicSession>> byTopic = new HashMap<>();
        for (TopicSession s : sessions) {
            byTopic.computeIfAbsent(s.getTopicTag(), k -> new ArrayList<>()).add(s);
        }

        // Get total questions per topic from DB
        List<Object[]> totals = questionRepository.countCoreByTopicTag();
        Map<String, Integer> totalMap = new HashMap<>();
        for (Object[] row : totals) {
            totalMap.put((String) row[0], ((Number) row[1]).intValue());
        }

        List<TopicProgressResponse> result = new ArrayList<>();
        for (Map.Entry<String, List<TopicSession>> entry : byTopic.entrySet()) {
            String tag = entry.getKey();
            List<TopicSession> tagSessions = entry.getValue();
            int total = totalMap.getOrDefault(tag, 0);

            int maxSeen = tagSessions.stream().mapToInt(TopicSession::getQuestionsSeen).max().orElse(0);
            long completedRuns = tagSessions.stream().filter(s -> s.getQuestionsSeen() >= s.getQuestionsTotal()).count();

            // Best accuracy across completed runs only (seen = total)
            double bestAccuracy = tagSessions.stream()
                    .filter(s -> s.getQuestionsSeen() >= s.getQuestionsTotal() && s.getQuestionsSeen() > 0)
                    .mapToDouble(s -> (double) s.getCorrectCount() / s.getQuestionsSeen() * 100)
                    .max().orElse(-1);

            result.add(new TopicProgressResponse(
                    tag, total, maxSeen, completedRuns,
                    bestAccuracy >= 0 ? (int) Math.round(bestAccuracy) : -1));
        }
        return result;
    }
}