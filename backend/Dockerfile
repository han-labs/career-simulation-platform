# syntax=docker/dockerfile:1
FROM maven:3.9.11-eclipse-temurin-17 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests -Djacoco.skip=true package

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S careersim && adduser -S careersim -G careersim
RUN mkdir -p /app/private-assets && chown careersim:careersim /app/private-assets
COPY --from=build /workspace/target/career-simulation-platform-0.1.0-SNAPSHOT.jar app.jar
USER careersim
EXPOSE 8080
ENTRYPOINT ["java", "-Djava.net.preferIPv4Stack=true", "-Duser.timezone=Asia/Ho_Chi_Minh", "-jar", "/app/app.jar"]
