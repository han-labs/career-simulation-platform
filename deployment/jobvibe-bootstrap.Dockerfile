FROM node:22-alpine AS translations
WORKDIR /source
COPY scripts/us03-translations.mjs scripts/
COPY frontend/src/shared/i18n/contentMessages.js frontend/src/shared/i18n/assessmentMessages.js frontend/src/shared/i18n/
RUN node scripts/us03-translations.mjs /quiz-translations.json

FROM maven:3.9.11-eclipse-temurin-17
WORKDIR /workspace
COPY backend/pom.xml .
COPY backend/src src
COPY --from=translations /quiz-translations.json /quiz-translations.json
RUN mvn -B test-compile
ENTRYPOINT ["mvn", "-B", "-Dtest=LocalCareerQuizBootstrapTest", "-Dlogging.level.root=WARN", "test"]
