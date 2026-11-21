# syntax=docker/dockerfile:1
# Stage 1: build file jar bằng Maven wrapper
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# Thư viện Maven lưu trong cache của BuildKit (/root/.m2), giữ lại giữa các lần build:
# đổi pom.xml (thêm 1 thư viện) chỉ tải thư viện MỚI, không tải lại toàn bộ.
# .mvn/settings.xml ép mọi kho về Maven Central (bỏ các kho thừa do POM của Flyway khai báo).
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B package -DskipTests

# Stage 2: image chạy, chỉ chứa JRE + file jar
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
