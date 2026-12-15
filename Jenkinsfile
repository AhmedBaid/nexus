boolean deploymentStarted = false
String e2eApplicationNetwork = null
boolean jenkinsJoinedE2eNetwork = false

def rollbackToLastHealthyRelease() {
    echo 'Attempting to rollback to the last successful release (code + images)...'

    // 1. Verify if the last successful git tag exists
    def tagExists = sh(
        returnStatus: true,
        script: 'git rev-parse --verify last-successful-release >/dev/null 2>&1'
    ) == 0

    if (!tagExists) {
        echo 'No previous successful git release tag found. Code rollback is not possible.'
        return
    }

    // 2. Checkout the last good commit to restore code and configuration state
    echo 'Checking out the last successful git commit...'
    sh '''
        git checkout last-successful-release
    '''

    // 3. Restore the .env file from credentials so docker compose has its variables
    echo 'Restoring .env file for rollback...'
    try {
        withCredentials([
            file(
                credentialsId: 'buy01-env-file',
                variable: 'ENV_FILE'
            )
        ]) {
            sh '''
                cp "$ENV_FILE" .env
                echo ".env file restored successfully for rollback."
            '''
        }
    } catch (Exception e) {
        echo "WARNING: Could not restore .env file during rollback: ${e.message}"
    }

    // 4. Verify Docker images exist
    def allServices = "${BACKEND_SERVICES} ${FRONTEND_SERVICE}".tokenize()
    def allTagsExist = true

    for (service in allServices) {
        def imageExists = sh(
            returnStatus: true,
            script: "docker image inspect buy01/${service}:last-successful >/dev/null 2>&1"
        ) == 0

        if (!imageExists) {
            echo "Missing :last-successful tag for service: buy01/${service}"
            allTagsExist = false
        }
    }

    if (!allTagsExist) {
        echo 'Not all services have a valid last-successful tag. Rollback is not possible.'
        return
    }

    echo 'Previous git commit, environment file, and Docker images verified. Restoring the last successful release.'

    def rollbackStatus = sh(
        returnStatus: true,
        script: '''

            test -f .env
            IMAGE_TAG=last-successful \
            docker compose up -d --no-build --remove-orphans --wait --wait-timeout 180
        '''
    )

    if (rollbackStatus != 0) {
        echo 'Rollback failed. Manual intervention is required (check container health or logs).'
    } else {
        echo 'Previous release (code + images) restored successfully.'
    }
}

def sendNotification(String status) {
    try {
        mail(
            to: "${EMAIL_RECIPIENT}",
            subject: "${status}: ${JOB_NAME} #${BUILD_NUMBER}",
            body: """
                Build: ${BUILD_URL}
                Status: ${status}
            """
        )
    } catch (Exception e) {
        echo "WARNING: Email notification failed: ${e.message}"
    }
}

def parseTagVersion(String tag) {
    if (!tag) {
        return null
    }
    def matcher = (tag.trim() =~ /^v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/)
    if (!matcher.matches()) {
        return null
    }
    def version = matcher.group(1)
    // A tag ending in -SNAPSHOT is a snapshot; anything else (e.g. -RELEASE or a
    // bare semantic version) is treated as a release.
    def releaseType = version.toUpperCase().endsWith('-SNAPSHOT') ? 'SNAPSHOT' : 'RELEASE'
    return [
        version: version,
        releaseType: releaseType,
        isSnapshot: releaseType == 'SNAPSHOT',
        isRelease: releaseType == 'RELEASE'
    ]
}

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    triggers {
        githubPush()
    }

    environment {
        EMAIL_RECIPIENT = 'baidahmed2005@gmail.com'
        BACKEND_SERVICES = 'discovery-service user-service product-service media-service api-gateway order-service'
        FRONTEND_SERVICE = 'frontend'
        NEXUS_DOCKER_REGISTRY = 'localhost:8082'
    }

    stages {
        // 1. Get the source code
        stage('Checkout') {
            steps {
                checkout scm
                sh '''
                    echo "Current commit:"
                    git log -1 --oneline
                '''
            }
        }
        // 2. Determinate Version
        stage('Determine Version') {
            steps {
                script {
                    // Make sure tags are available for detection.
                    sh(script: 'git fetch --tags --force 2>/dev/null || true', returnStatus: true)

                    def tag = env.TAG_NAME?.trim()
                    if (!tag) {
                        tag = sh(
                            returnStdout: true,
                            script: 'git describe --tags --exact-match 2>/dev/null || true'
                        ).trim()
                    }

                    def parsed = parseTagVersion(tag)
                    if (parsed) {
                        env.IMAGE_TAG = parsed.version
                        env.ARTIFACT_VERSION = parsed.version
                        env.RELEASE_TYPE = parsed.releaseType
                        env.IS_RELEASE = parsed.isRelease.toString()
                        env.IS_SNAPSHOT = parsed.isSnapshot.toString()
                    } else {
                        // No matching git tag -> untagged CI build, treated as a snapshot.
                        env.IMAGE_TAG = "ci-${BUILD_NUMBER}"
                        env.ARTIFACT_VERSION = '0.0.1-SNAPSHOT'
                        env.RELEASE_TYPE = 'SNAPSHOT'
                        env.IS_RELEASE = 'false'
                        env.IS_SNAPSHOT = 'true'
                    }

                    echo "Tag: ${tag ?: '(none)'}"
                    echo "Release type: ${env.RELEASE_TYPE}"
                    echo "Is release: ${env.IS_RELEASE}"
                    echo "Is snapshot: ${env.IS_SNAPSHOT}"
                    echo "Docker image tag: ${env.IMAGE_TAG}"
                    echo "Artifact version: ${env.ARTIFACT_VERSION}"
                }
            }
        }

        // 2. Retrieve .env securely from Jenkins Credentials
        stage('Prepare Secrets') {
            steps {
                withCredentials([
                    file(
                        credentialsId: 'buy01-env-file',
                        variable: 'ENV_FILE'
                    )
                ]) {
                    sh '''
                        cp "$ENV_FILE" .env
                        echo ".env file prepared successfully."
                    '''
                }
            }
        }

        // 3. Configure Maven and Nexus credentials
        stage('Configure Nexus') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'nexus-maven-deployer',
                        usernameVariable: 'NEXUS_USER',
                        passwordVariable: 'NEXUS_PASSWORD'
                    )
                ]) {
                    writeFile file: 'settings-nexus.xml', text: """\
                        <settings>
                            <servers>
                                <server>
                                    <id>nexus-public</id>
                                    <username>${env.NEXUS_USER}</username>
                                    <password>${env.NEXUS_PASSWORD}</password>
                                </server>
                                <server>
                                    <id>nexus-releases</id>
                                    <username>${env.NEXUS_USER}</username>
                                    <password>${env.NEXUS_PASSWORD}</password>
                                </server>
                                <server>
                                    <id>nexus-snapshots</id>
                                    <username>${env.NEXUS_USER}</username>
                                    <password>${env.NEXUS_PASSWORD}</password>
                                </server>
                            </servers>
                            <mirrors>
                                <mirror>
                                    <id>nexus-public</id>
                                    <mirrorOf>*</mirrorOf>
                                    <url>http://nexus:8081/repository/maven-public/</url>
                                </mirror>
                            </mirrors>
                        </settings>
                        """
                    sh 'chmod 600 "$WORKSPACE/settings-nexus.xml"'
                }
            }
        }

        // 4. Build every backend service and the frontend
        stage('Build') {
            steps {
                sh '''
                    echo "Building backend services ...."
                    for service in $BACKEND_SERVICES; do
                        echo "Building $service"
                        IMAGE_TAG="${IMAGE_TAG}" \
                            docker compose build "$service"
                    done
                    echo "Building frontend..."
                    IMAGE_TAG="${IMAGE_TAG}" \
                        docker compose build "$FRONTEND_SERVICE"
                '''
            }
        }
        // 5. Run tests and generate coverage reports for backend and frontend
        stage('Tests') {
            steps {
                sh '''
                    for service in $BACKEND_SERVICES; do
                        service_dir="backend/$service"
                        echo "Testing $service"
                        cd "$service_dir"
                        case "$service" in
                            api-gateway|user-service|order-service)
                                chmod +x mvnw
                                ./mvnw -B clean verify
                                ;;
                            *)
                                chmod +x gradlew
                                ./gradlew --no-daemon clean test jacocoTestReport
                                ;;
                        esac
                        cd "$WORKSPACE"
                    done
                    echo "Testing frontend..."
                    cd "$WORKSPACE/frontend"
                    npm ci
                    npm run test -- --watch=false --coverage
                    echo "All tests and coverage reports generated!"
                '''
            }
        }

        // 6. SonarQube
        stage('SonarQube') {
            steps {
                script {
                    // 1. Scan all backend services
                    def backendServices = env.BACKEND_SERVICES.tokenize()
                    for (service in backendServices) {
                        echo "Analyzing backend service: ${service}"
                        dir("backend/${service}") {
                            withSonarQubeEnv('sonarqube') {
                                if (service in ['api-gateway', 'user-service', 'order-service']) {
                                    sh """
                                        echo "Running SonarQube analysis for ${service}..."
                                        chmod +x mvnw
                                        ./mvnw org.sonarsource.scanner.maven:sonar-maven-plugin:sonar \
                                            -Dsonar.projectKey=buy01-${service} \
                                            -Dsonar.projectName=buy01-${service} \
                                            -Dsonar.coverage.jacoco.xmlReportPaths=target/site/jacoco/jacoco.xml \
                                            -Dsonar.token=\$SONAR_AUTH_TOKEN
                                    """
                                } else {
                                    sh """
                                        chmod +x gradlew
                                        ./gradlew --no-daemon sonar \
                                            -Dsonar.projectKey=buy01-${service} \
                                            -Dsonar.projectName=buy01-${service} \
                                            -Dsonar.coverage.jacoco.xmlReportPaths=build/reports/jacoco/test/jacocoTestReport.xml \
                                            -Dsonar.token=\$SONAR_AUTH_TOKEN
                                    """
                                }
                            }
                        }
                        // 2. Check Quality Gates for each backend service
                        echo "Waiting for Quality Gate: ${service}"
                        timeout(
                            time: 5,
                            unit: 'MINUTES'
                        ) {
                            waitForQualityGate abortPipeline: true
                        }
                    }

                    // 3. Scan frontend service using resolved tool path
                    echo 'Analyzing frontend service'
                    dir('frontend') {
                        withSonarQubeEnv('sonarqube') {
                            def scannerHome = tool 'SonarScanner'
                            sh """
                                ${scannerHome}/bin/sonar-scanner \
                                    -Dsonar.projectKey=buy01-frontend \
                                    -Dsonar.projectName=buy01-frontend \
                                    -Dsonar.sources=src \
                                    -Dsonar.tests=src \
                                    -Dsonar.test.inclusions="**/*.spec.ts,**/*.test.ts" \
                                    -Dsonar.coverage.exclusions="**/*.spec.ts,**/*.test.ts" \
                                    -Dsonar.javascript.lcov.reportPaths=coverage/front-end/lcov.info \
                                    -Dsonar.token=\$SONAR_AUTH_TOKEN
                            """
                        }
                    }

                    // 4. Check Quality Gates for frontend service
                    echo 'Waiting for Quality Gate: frontend'
                    timeout(
                            time: 5,
                            unit: 'MINUTES'
                        ) {
                            waitForQualityGate abortPipeline: true
                    }
                }
            }
        }

        // 7. Publish artifacts to Nexus
        stage('Publish to Nexus') {
            stages {
                stage('Maven Artifacts') {
                    steps {
                        sh '''
                            trap 'rm -f "$WORKSPACE/settings-nexus.xml"' EXIT
                            for service in api-gateway user-service order-service; do
                                service_dir="$WORKSPACE/backend/$service"
                                echo "Publishing Maven artifacts for $service (version: ${ARTIFACT_VERSION})"
                                cd "$service_dir"
                                chmod +x mvnw
                                ./mvnw -B -s "$WORKSPACE/settings-nexus.xml" -DskipTests \
                                    -Drevision="${ARTIFACT_VERSION}" deploy
                            done
                        '''
                    }
                }

                stage('Gradle Artifacts') {
                    steps {
                        withCredentials([
                            usernamePassword(
                                credentialsId: 'nexus-maven-deployer',
                                usernameVariable: 'NEXUS_USER',
                                passwordVariable: 'NEXUS_PASSWORD'
                            )
                        ]) {
                            sh '''
                                for service in discovery-service product-service media-service; do
                                    service_dir="$WORKSPACE/backend/$service"
                                    echo "Publishing Gradle artifacts for $service (version: ${ARTIFACT_VERSION})"
                                    cd "$service_dir"
                                    chmod +x gradlew
                                    ./gradlew --no-daemon -Prevision="${ARTIFACT_VERSION}" publish
                                done
                            '''
                        }
                    }
                }
            }
        }

        stage('Publish Docker Images') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'nexus-maven-deployer',
                        usernameVariable: 'NEXUS_USER',
                        passwordVariable: 'NEXUS_PASSWORD'
                    )
                ]) {
                    sh '''
                        trap 'docker logout "$NEXUS_DOCKER_REGISTRY" >/dev/null 2>&1 || true' EXIT
                        echo "$NEXUS_PASSWORD" | docker login "$NEXUS_DOCKER_REGISTRY" --username "$NEXUS_USER" --password-stdin

                        for service in $BACKEND_SERVICES $FRONTEND_SERVICE; do
                            source_image="buy01/${service}:${IMAGE_TAG}"
                            nexus_image="${NEXUS_DOCKER_REGISTRY}/buy01/${service}:${IMAGE_TAG}"
                            echo "Publishing Docker image for $service"
                            docker tag "$source_image" "$nexus_image"
                            docker push "$nexus_image"
                        done
                    '''
                }
            }
        }

        // 8. Deploy and wait until containers are healthy
        stage('Deploy & Health Check') {
            steps {
                script {
                    deploymentStarted = true
                    echo "Deployment flag set to: ${deploymentStarted}"
                }
                sh '''
                    test -f .env
                    echo "Deploying release ${IMAGE_TAG}..."
                    IMAGE_TAG="${IMAGE_TAG}" \
                    docker compose up \
                    -d \
                    --no-build \
                    --remove-orphans \
                    --wait \
                    --wait-timeout 180

                    echo "Deployment completed. Container status:"
                    docker compose ps
                '''
            }
        }
        // 9. end to end tests
        stage('E2E Tests') {
            steps {
                script {
                    e2eApplicationNetwork = sh(
                        returnStdout: true,
                        script: '''
                            docker inspect api-gateway \
                                --format '{{range $network, $config := .NetworkSettings.Networks}}{{println $network}}{{end}}' \
                                | head -n 1
                        '''
                    ).trim()
                    if (!e2eApplicationNetwork) {
                        error('Could not determine the Docker network used by api-gateway.')
                    }

                    def jenkinsNetworks = sh(
                        returnStdout: true,
                        script: '''
                            docker inspect jenkins \
                                --format '{{range $network, $config := .NetworkSettings.Networks}}{{println $network}}{{end}}'
                        '''
                    ).trim().readLines()

                    if (!jenkinsNetworks.contains(e2eApplicationNetwork)) {
                        sh "docker network connect '${e2eApplicationNetwork}' jenkins"
                        jenkinsJoinedE2eNetwork = true
                    }

                    sh 'docker exec jenkins curl --fail --silent --show-error http://api-gateway:8080/actuator/health'
                }

                sh '''
                echo "Installing Playwright Chromium..."
                cd "$WORKSPACE/frontend"
                npx playwright install --with-deps chromium

                echo "Running E2E tests..."
                BACKEND_URL=http://api-gateway:8080 CI=true npm run e2e

                echo "E2E tests completed!"
            '''
            }
        }
    }

    post {
        success {
            script {
                if (env.IS_RELEASE == 'true') {
                    sh '''
                        echo "Marking this release as last-successful and updating git tag..."
                        CURRENT_COMMIT=$(git rev-parse HEAD)
                        echo "Current successful commit: $CURRENT_COMMIT"

                        # Update the git tag to point to this last successful commit
                        git tag -f last-successful-release "$CURRENT_COMMIT"

                        # Update Docker images to point to the last-successful tag
                        for service in $BACKEND_SERVICES $FRONTEND_SERVICE; do
                            docker image tag \
                                "buy01/${service}:${IMAGE_TAG}" \
                                "buy01/${service}:last-successful"
                        done
                    '''
                } else {
                    echo 'Snapshot build succeeded. Skipping last-successful-release tag update.'
                }

                sendNotification('SUCCESS')
            }
        }

        failure {
            script {
                echo "DEBUG: Pipeline failed. deploymentStarted = ${deploymentStarted}"
                if (deploymentStarted) {
                    echo 'Deployment had started. Triggering rollback (code + images)...'
                    rollbackToLastHealthyRelease()
                } else {
                    echo 'Pipeline failed before deployment. Skipping rollback.'
                }

                sendNotification('FAILED')
            }
        }

        always {
            script {
                if (jenkinsJoinedE2eNetwork) {
                    def disconnectStatus = sh(
                        returnStatus: true,
                        script: "docker network disconnect '${e2eApplicationNetwork}' jenkins"
                    )
                    if (disconnectStatus != 0) {
                        echo "WARNING: Could not disconnect Jenkins from Docker network ${e2eApplicationNetwork}."
                    }
                }
            }
            sh 'rm -f .env settings-nexus.xml'
            echo "Pipeline result: ${currentBuild.currentResult}"
        }
    }
}
