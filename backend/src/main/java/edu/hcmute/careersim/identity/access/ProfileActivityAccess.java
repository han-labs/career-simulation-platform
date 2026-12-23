package edu.hcmute.careersim.identity.access;

import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.QuizHighlight;
import java.util.List;

public interface ProfileActivityAccess {
    List<String> completedExperiences(long student);

    List<String> practicedSkills(long student);

    List<String> assessmentTypes(long student);

    default List<QuizHighlight> quizHighlights(long student) {
        return List.of();
    }
}
