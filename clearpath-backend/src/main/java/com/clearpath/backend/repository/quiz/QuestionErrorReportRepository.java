package com.clearpath.backend.repository.quiz;

import com.clearpath.backend.entity.quiz.QuestionErrorReport;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuestionErrorReportRepository extends JpaRepository<QuestionErrorReport, Long> {
}
