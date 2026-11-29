package edu.hcmute.careersim.identity.access;

/** Resolves an owned CV version while the enrollment transaction holds the Student lock. */
public interface EnrollmentCvAccess {
    Long resolve(long student, Long requestedCv);
}
