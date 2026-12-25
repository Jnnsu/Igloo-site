# Igloo Site

연간 목표를 세우고 달성 과정을 기록하는 앱 Igloo의 공식 웹사이트.

- 사이트 주소: https://igloo.page
- 배포: Cloudflare Workers Builds
- 배포 브랜치: `main`

## 파일 구성

- `public/index.html` — Igloo 소개 페이지
- `public/app-ads.txt` — AdMob 광고 판매자 확인 파일

## 배포

Cloudflare Workers Builds는 `main`의 저장소 루트에서 `npx wrangler deploy`를 실행합니다. 루트의 `wrangler.jsonc`가 `worker/index.mjs`와 `public/`을 연결합니다.

친구 초대 공개 전에는 운영 Supabase에 Stack의 초대 마이그레이션을 적용하고, Worker 런타임 변수에 `SUPABASE_URL`과 `SUPABASE_PUBLISHABLE_KEY`를 설정합니다. 배포 후 실제 초대 링크, 미리보기 이미지, 기존 홈페이지와 `/app-ads.txt`를 확인합니다.

업로드 없이 번들을 확인하려면 저장소 루트에서 `npx wrangler deploy --dry-run`을 실행합니다.
