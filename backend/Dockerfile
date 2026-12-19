# Stage 1: Build Spring Boot JAR
FROM maven:3.9.9-eclipse-temurin-22 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package -DskipTests

# Stage 2: Runtime with Java 22 + C++ (g++), Python 3, Node.js for in-app compiler
FROM eclipse-temurin:22-jdk-jammy
WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends g++ python3 nodejs && \
    rm -rf /var/lib/apt/lists/*

COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java -Xms64m -Xmx192m -XX:MaxMetaspaceSize=96m -XX:ReservedCodeCacheSize=48m -XX:+UseSerialGC -Dserver.port=${PORT:-8080} -jar app.jar"]
