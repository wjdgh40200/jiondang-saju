# 지온사주 사주·궁합 — 안드로이드 앱 (WebView)

`https://wjdgh40200.github.io/jiondang-saju/` 사이트를 그대로 감싼 안드로이드 앱입니다.
앱은 웹사이트를 열어 보여 주므로, 사이트를 고치면 앱을 다시 설치하지 않아도 최신 내용이 보입니다.

- 패키지명: `com.jiondang.saju`
- 앱 이름: 지온사주 사주·궁합
- minSdk 24 (안드로이드 7.0 이상) / targetSdk 34
- AGP 8.2.2 + Gradle 8.5, JDK 17

## APK 만들기 (GitHub Actions)

1. 저장소에 `.github/workflows/build-apk.yml` 을 추가합니다.
   (`android/github-workflow-build-apk.yml` 파일 내용을 그대로 붙여넣으면 됩니다.)
2. **Actions** 탭 → **APK 빌드** → **Run workflow** 를 누릅니다.
   (`android/` 폴더가 바뀌면 자동으로도 실행됩니다.)
3. 빌드가 끝나면 **Releases** 의 `apk-latest` 에서 `지온사주_사주궁합.apk` 를 내려받습니다.
   같은 파일이 해당 실행 화면의 **Artifacts**(`jiondang-saju-apk`)에도 들어 있습니다.

## 내 컴퓨터에서 빌드하기

Android Studio에서 이 `android/` 폴더를 열고 Run 하거나, 명령줄에서:

```
cd android
gradle assembleRelease      # app/build/outputs/apk/release/app-release.apk
gradle assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
```

Gradle wrapper(`gradlew`)는 저장소에 넣지 않았습니다. 설치된 Gradle(8.5)을 쓰거나
Android Studio가 물어볼 때 wrapper 생성을 허용하면 됩니다.

## 서명

출시용 키가 따로 없어 `release` 빌드도 `debug` 키스토어로 서명합니다.
그래서 `app-release.apk` 도 휴대폰에 그대로 설치됩니다.
나중에 Play 스토어에 올리려면 정식 키스토어를 만들어 `app/build.gradle` 의
`signingConfigs` 에 넣고, 키 파일은 저장소에 올리지 마세요(.gitignore 처리됨).

## 아이콘

`지온사주_웹앱_아이콘.png` 원본에서 문양 부분만 잘라 각 밀도(mdpi 48 ~ xxxhdpi 192)의
`ic_launcher.png` / `ic_launcher_round.png` 와 적응형 아이콘 전경(`ic_launcher_foreground.png`)을
만들어 넣었습니다. 배경색은 `#0A131A`.
