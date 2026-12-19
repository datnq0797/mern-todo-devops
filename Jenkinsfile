// Jenkins Pipeline - MERN Todo
// Credentials can tao trong Jenkins:
//   dockerhub-cred : Username with password (Docker Hub user + access token)
//   vps-ssh-key    : SSH Username with private key (user tren VPS, vd: ubuntu)
//   vps-host       : Secret text (IP hoac domain VPS)
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    environment {
        DOCKERHUB = credentials('dockerhub-cred')        // -> DOCKERHUB_USR / DOCKERHUB_PSW
        BACKEND_IMAGE  = "${DOCKERHUB_USR}/todo-backend"
        FRONTEND_IMAGE = "${DOCKERHUB_USR}/todo-frontend"
        TAG = "${env.GIT_COMMIT ? env.GIT_COMMIT.take(7) : env.BUILD_NUMBER}"
        APP_DIR = "/opt/todo-app"
    }

    stages {
        stage('Checkout') {
            steps { checkout scm }
        }

        stage('Test backend') {
            steps {
                dir('backend') { sh 'npm ci && npm test' }
            }
        }

        stage('Build frontend') {
            steps {
                dir('frontend') { sh 'npm ci && CI=false npm run build' }
            }
        }

        stage('Build Docker images') {
            steps {
                sh '''
                  docker build -t $BACKEND_IMAGE:$TAG  -t $BACKEND_IMAGE:latest  ./backend
                  docker build -t $FRONTEND_IMAGE:$TAG -t $FRONTEND_IMAGE:latest ./frontend
                '''
            }
        }

        stage('Push Docker Hub') {
            steps {
                sh '''
                  echo "$DOCKERHUB_PSW" | docker login -u "$DOCKERHUB_USR" --password-stdin
                  docker push $BACKEND_IMAGE:$TAG  && docker push $BACKEND_IMAGE:latest
                  docker push $FRONTEND_IMAGE:$TAG && docker push $FRONTEND_IMAGE:latest
                '''
            }
        }

        stage('Deploy VPS') {
            when { branch 'main' }
            steps {
                withCredentials([
                    sshUserPrivateKey(credentialsId: 'vps-ssh-key', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER'),
                    string(credentialsId: 'vps-host', variable: 'VPS_HOST')
                ]) {
                    sh '''
                      SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=no"
                      scp $SSH_OPTS -r docker-compose.yml monitoring deploy $SSH_USER@$VPS_HOST:$APP_DIR/
                      ssh $SSH_OPTS $SSH_USER@$VPS_HOST "chmod +x $APP_DIR/deploy/deploy.sh && $APP_DIR/deploy/deploy.sh $TAG"
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
            sh 'docker image prune -f || true'
        }
        success { echo "Deploy thanh cong tag ${TAG}" }
        failure { echo "Pipeline that bai - xem log" }
    }
}
