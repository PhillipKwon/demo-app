// demo-app CI 파이프라인
// 소스가 바뀌면 이미지를 빌드해 Docker Hub에 올리고, demo-deploy의 이미지 태그를 바꿔 커밋한다.
// 클러스터에는 직접 배포하지 않는다. Argo CD가 demo-deploy의 변경을 보고 반영한다(GitOps).
pipeline {
  agent {
    kubernetes {
      // 빌드마다 뜨는 Pod: jnlp(기본 컨테이너, git 포함) + kaniko(이미지 빌드)
      yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
    - name: kaniko
      # Kaniko는 2025년 6월 보관(archived)됐다. 마지막 판을 고정해 쓴다 (debug 판에만 셸이 있어 Jenkins sh 단계를 쓸 수 있다)
      image: gcr.io/kaniko-project/executor:v1.24.0-debug
      command: ["/busybox/cat"]
      tty: true
      volumeMounts:
        # Docker Hub push 자격 증명 (Secret dockerhub-config → /kaniko/.docker/config.json)
        - name: docker-config
          mountPath: /kaniko/.docker
  volumes:
    - name: docker-config
      secret:
        secretName: dockerhub-config
        items:
          - key: .dockerconfigjson
            path: config.json
'''
    }
  }
  // GitHub 웹훅이 사내망 Jenkins까지 오지 못해 1분마다 저장소를 확인한다
  triggers { pollSCM('* * * * *') }
  options {
    // 같은 저장소를 동시에 고치지 않게 한 번에 하나만
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
  }
  environment {
    IMAGE = 'docker.io/phillip0919/demo-app'
    DEPLOY_REPO = 'github.com/PhillipKwon/demo-deploy.git'
  }
  stages {
    stage('태그 정하기') {
      steps {
        script {
          // 빌드번호-커밋 7자리: 태그만 보고 어떤 소스로 만든 이미지인지 안다 (latest는 쓰지 않는다)
          env.TAG = "${env.BUILD_NUMBER}-${env.GIT_COMMIT.substring(0, 7)}"
        }
        echo "이미지 태그: ${env.TAG}"
      }
    }
    stage('이미지 빌드·push (Kaniko)') {
      steps {
        container('kaniko') {
          // Dockerfile의 2단계 빌드(Node → nginx)를 Docker 데몬 없이 실행하고 Docker Hub에 올린다
          sh '''
            /kaniko/executor \
              --context "dir://${WORKSPACE}" \
              --dockerfile "${WORKSPACE}/Dockerfile" \
              --build-arg "BUILD_TAG=${TAG}" \
              --destination "${IMAGE}:${TAG}"
          '''
        }
      }
    }
    stage('배포 매니페스트 갱신 (demo-deploy)') {
      steps {
        // demo-deploy 쓰기 전용 GitHub 토큰. 로그에는 ****로 가려진다
        withCredentials([usernamePassword(credentialsId: 'github-demo-deploy', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
          sh '''
            rm -rf demo-deploy
            git clone "https://${GH_USER}:${GH_TOKEN}@${DEPLOY_REPO}" demo-deploy
            cd demo-deploy
            # stable·canary의 이미지 태그를 새 태그로 바꾼다
            sed -i "s#image: ${IMAGE}:.*#image: ${IMAGE}:${TAG}#" deployment-stable.yaml deployment-canary.yaml
            git -c user.name="jenkins" -c user.email="jenkins@k8s02.internal" commit -am "deploy: demo-app ${TAG}"
            git push origin main
          '''
        }
      }
    }
  }
}
