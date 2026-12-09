export function App() {
  const receivedCard = /^\/card\/[A-Za-z0-9_-]{16}$/.test(location.pathname);
  const receivedPng = `${location.pathname}.png`;

  return (
    <main>
      <div
        id="scene"
        role="region"
        aria-label="3D 테라리움. 방향키로 회전, 더하기와 빼기로 확대 및 축소"
        tabIndex={0}
      ></div>
      <header>
        <p>Christmas in a Jar</p>
        <h1>유리병 속 첫눈</h1>
      </header>
      <p id="status" role="status">
        작은 겨울 숲을 준비하고 있어요…
      </p>
      <dialog id="card-dialog" aria-label="크리스마스 편지">
        <canvas id="large-card" width="800" height="1000"></canvas>
        <label className="letter-input">
          편지 내용
          <textarea
            id="letter"
            rows={3}
            maxLength={180}
            placeholder="전하고 싶은 말을 적어보세요"
          ></textarea>
        </label>
        <div className="card-actions">
          <button id="pick-photo">사진 넣기</button>
          <button id="cutout" type="button">
            인물 배경 지우기
          </button>
          <button id="restore-photo" type="button" hidden>
            원본 복원
          </button>
          <button id="share-card">링크 공유</button>
          <button id="save-card">PNG 저장</button>
          <button id="close-card">닫기</button>
        </div>
        <input id="photo" type="file" accept="image/*" hidden />
        <p id="card-status" role="status"></p>
      </dialog>
      {receivedCard && (
        <dialog id="received-card-dialog" aria-label="받은 크리스마스 편지">
          <img
            id="received-card"
            src={receivedPng}
            width={800}
            height={1000}
            loading="lazy"
            alt="받은 크리스마스 편지"
          />
          <div className="card-actions">
            <a href={receivedPng} download="christmas-card-2027.png">
              PNG 저장
            </a>
            <a href="/?compose=1">나도 보내기</a>
            <form method="dialog">
              <button>닫기</button>
            </form>
          </div>
        </dialog>
      )}
      <footer>
        <div className="controls">
          <button id="light" aria-pressed="true">
            ✦ 조명 켜짐
          </button>
          <div className="audio-controls" id="audio-controls">
            <div className="carol-control">
              <button id="music" aria-pressed="false">
                ♫ 캐럴 재생
              </button>
              <div className="volume-panel" id="volume-panel">
                <label>
                  볼륨{" "}
                  <input
                    id="volume"
                    type="range"
                    min="0"
                    max="100"
                    defaultValue="45"
                  />
                </label>
              </div>
            </div>
          </div>
          <button id="open-card">
            {receivedCard ? "카드 열어보기" : "편지 열기"}
          </button>
          <button id="reset">처음 시점</button>
        </div>
        <small>드래그로 회전 · 휠 또는 두 손가락으로 확대</small>
      </footer>
    </main>
  );
}
