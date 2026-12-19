# Stage 1: Build Spring Boot jar
FROM eclipse-temurin:21-jdk AS builder
WORKDIR /app

COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle ./gradle
RUN sed -i 's/\r$//' gradlew && chmod +x gradlew

COPY src ./src
RUN ./gradlew bootJar --no-daemon -x test && \
    JAR_FILE=$(ls build/libs/*.jar | grep -v -- '-plain.jar' | head -n 1) && \
    cp "$JAR_FILE" /app/app.jar

# Stage 2: Lightweight runtime
FROM eclipse-temurin:21-jre
WORKDIR /app

COPY --from=builder /app/app.jar /app/app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
