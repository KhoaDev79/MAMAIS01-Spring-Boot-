# Stage 1: build file jar bằng Maven wrapper
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# Tải dependency trước để tận dụng cache khi chỉ sửa code
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src src
RUN ./mvnw -B package -DskipTests

# Stage 2: image chạy, chỉ chứa JRE + file jar
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
