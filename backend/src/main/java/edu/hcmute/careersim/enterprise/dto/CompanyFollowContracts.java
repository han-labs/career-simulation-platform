package edu.hcmute.careersim.enterprise.dto;

import java.time.Instant;

public final class CompanyFollowContracts {
    private CompanyFollowContracts() {}

    public record FollowedCompany(
            String enterpriseId,
            String name,
            String industry,
            String companySize,
            String location,
            String website,
            boolean logo,
            String companyLogoUrl,
            long openJobCount,
            Instant followedAt) {}
}
