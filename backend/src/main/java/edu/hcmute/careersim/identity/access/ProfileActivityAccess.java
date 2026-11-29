package edu.hcmute.careersim.identity.access;

import java.util.List;

public interface ProfileActivityAccess {
    List<String> completedExperiences(long student);

    List<String> practicedSkills(long student);

    List<String> assessmentTypes(long student);
}
