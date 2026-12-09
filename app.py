import json
import os
from datetime import date, datetime
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, session
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()
app = Flask(__name__)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY") or os.urandom(32)
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv(
    "DATABASE_URL", "sqlite:///really_demo.db"
)
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.getenv("COOKIE_SECURE", "false").lower() == "true"
db = SQLAlchemy(app)


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(40), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(40), nullable=False, default="민준")
    target_date = db.Column(db.Date, nullable=True)


class Attempt(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    exam_name = db.Column(db.String(100), nullable=False)
    score = db.Column(db.Integer, nullable=False)
    correct_count = db.Column(db.Integer, nullable=False)
    elapsed_seconds = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    feedback = db.Column(db.String(255), nullable=True)


class Answer(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey("attempt.id"), nullable=False)
    question_no = db.Column(db.Integer, nullable=False)
    selected = db.Column(db.Integer, nullable=True)
    confidence = db.Column(db.Integer, nullable=True)
    correct = db.Column(db.Boolean, nullable=False)
    bookmarked = db.Column(db.Boolean, default=False)
    elapsed_seconds = db.Column(db.Integer, default=0)
    revisit_count = db.Column(db.Integer, default=0)
    visit_durations = db.Column(db.Text, nullable=True)
    attention = db.Column(db.Boolean, default=False)
    gaze_passage_ms = db.Column(db.Integer, default=0)
    gaze_choices_ms = db.Column(db.Integer, default=0)
    gaze_other_ms = db.Column(db.Integer, default=0)
    gaze_valid_samples = db.Column(db.Integer, default=0)
    gaze_missing_samples = db.Column(db.Integer, default=0)


QUESTIONS = [
    {"no": 1, "type": "듣기", "title": "다음 대화를 듣고, 여자의 마지막 말에 대한 남자의 응답으로 가장 적절한 것을 고르시오.", "passage": "W: I heard you are preparing for the school festival. How is it going?\nM: We have almost finished, but we still need a poster.", "choices": ["I'll bring it tomorrow.", "The festival was canceled.", "I don't like music.", "It is on the desk.", "Let's take a bus."], "answer": 1},
    {"no": 2, "type": "어휘", "title": "밑줄 친 부분의 의미로 가장 적절한 것을 고르시오.", "passage": "Small, consistent actions often have a greater impact than one dramatic effort. Progress grows when a useful habit is repeated.", "choices": ["규칙적인 행동", "우연한 사건", "극적인 실패", "타인의 평가", "빠른 포기"], "answer": 1},
    {"no": 3, "type": "빈칸", "title": "다음 빈칸에 들어갈 말로 가장 적절한 것을 고르시오.", "passage": "When information is difficult, rereading everything is not always efficient. Skilled readers first identify ______ and then return only to the evidence they need.", "choices": ["the central question", "every unfamiliar word", "the writer's hometown", "the page number", "their final score"], "answer": 1},
    {"no": 4, "type": "순서", "title": "주어진 글 다음에 이어질 글의 순서로 가장 적절한 것을 고르시오.", "passage": "A good decision is not simply a fast decision. (A) Evidence must be checked. (B) The choice can then be made. (C) First, the goal should be clear.", "choices": ["C-A-B", "A-C-B", "B-A-C", "C-B-A", "A-B-C"], "answer": 1},
    {"no": 5, "type": "요약", "title": "다음 글의 요지로 가장 적절한 것을 고르시오.", "passage": "Confidence is useful when it reflects evidence. Recording both an answer and confidence helps learners notice when a correct answer was based on uncertain reasoning.", "choices": ["정답과 확신도를 함께 기록하면 학습 습관을 이해할 수 있다.", "빠른 답은 항상 옳다.", "확신도는 점수와 무관하다.", "학습 기록은 필요 없다.", "오답만 복습해야 한다."], "answer": 1},
]


def login_required(fn):
    @wraps(fn)
    def wrapped(*args, **kwargs):
        if not session.get("user_id"):
            return jsonify({"error": "로그인이 필요합니다."}), 401
        return fn(*args, **kwargs)
    return wrapped


@app.route("/")
def index():
    return render_template("index.html")


@app.post("/api/register")
def register():
    data = request.get_json()
    username = data.get("username", "").strip()
    password = data.get("password", "")
    if len(username) < 3 or len(password) < 4:
        return jsonify({"error": "아이디 3자, 비밀번호 4자 이상 입력해 주세요."}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "이미 쓰는 아이디예요."}), 409
    user = User(username=username, name=data.get("name", "민준").strip() or "민준", password_hash=generate_password_hash(password), target_date=date(2027, 11, 18))
    db.session.add(user)
    db.session.commit()
    return jsonify({"ok": True})


@app.post("/api/login")
def login():
    data = request.get_json()
    user = User.query.filter_by(username=data.get("username", "").strip()).first()
    if not user or not check_password_hash(user.password_hash, data.get("password", "")):
        return jsonify({"error": "아이디 또는 비밀번호를 확인해 주세요."}), 401
    session["user_id"] = user.id
    return jsonify({"ok": True, "name": user.name})


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/me")
@login_required
def me():
    user = db.session.get(User, session["user_id"])
    return jsonify({"name": user.name, "username": user.username, "target_date": user.target_date.isoformat() if user.target_date else None})


@app.put("/api/target-date")
@login_required
def target_date():
    user = db.session.get(User, session["user_id"])
    user.target_date = date.fromisoformat(request.get_json()["target_date"])
    db.session.commit()
    return jsonify({"ok": True})


@app.get("/api/questions")
@login_required
def questions():
    return jsonify([{k: v for k, v in q.items() if k != "answer"} for q in QUESTIONS])


@app.post("/api/attempts")
@login_required
def save_attempt():
    payload = request.get_json()
    submitted = payload.get("answers", [])
    correct_count = 0
    attempt = Attempt(user_id=session["user_id"], exam_name="정말로 영어 미니 모의고사", score=0, correct_count=0, elapsed_seconds=payload.get("elapsed_seconds", 0))
    db.session.add(attempt)
    db.session.flush()
    for item in submitted:
        q = next(q for q in QUESTIONS if q["no"] == item["question_no"])
        is_correct = item.get("selected") == q["answer"]
        correct_count += int(is_correct)
        confidence = item.get("confidence")
        elapsed = item.get("elapsed_seconds", 0)
        raw_visit_durations = item.get("visit_durations") or []
        visit_durations = []
        if isinstance(raw_visit_durations, list):
            for value in raw_visit_durations[:3]:
                try:
                    visit_durations.append(max(0, int(value or 0)))
                except (TypeError, ValueError):
                    visit_durations.append(0)
        attention = is_correct and ((confidence or 0) <= 2 or elapsed >= 55)
        gaze = item.get("gaze") or {}
        gaze_total = sum(max(0, int(gaze.get(k, 0) or 0)) for k in ("passage_ms", "choices_ms", "other_ms"))
        choice_ratio = (max(0, int(gaze.get("choices_ms", 0) or 0)) / gaze_total) if gaze_total else 0
        attention = attention or (is_correct and choice_ratio >= 0.40)
        db.session.add(Answer(
            attempt_id=attempt.id, question_no=q["no"], selected=item.get("selected"),
            confidence=confidence, correct=is_correct, bookmarked=item.get("bookmarked", False),
            elapsed_seconds=elapsed, revisit_count=max(0, int(item.get("revisit_count", 0) or 0)),
            visit_durations=json.dumps(visit_durations), attention=attention,
            gaze_passage_ms=max(0, int(gaze.get("passage_ms", 0) or 0)),
            gaze_choices_ms=max(0, int(gaze.get("choices_ms", 0) or 0)),
            gaze_other_ms=max(0, int(gaze.get("other_ms", 0) or 0)),
            gaze_valid_samples=max(0, int(gaze.get("valid_samples", 0) or 0)),
            gaze_missing_samples=max(0, int(gaze.get("missing_samples", 0) or 0)),
        ))
    attempt.correct_count = correct_count
    attempt.score = round(correct_count / len(QUESTIONS) * 100)
    db.session.commit()
    return jsonify({"attempt_id": attempt.id})


def attempt_json(attempt):
    answers = Answer.query.filter_by(attempt_id=attempt.id).order_by(Answer.question_no).all()
    def answer_data(a):
        gaze_total = a.gaze_passage_ms + a.gaze_choices_ms + a.gaze_other_ms
        elapsed_ms = max(0, (a.elapsed_seconds or 0) * 1000)
        tracking_total = max(elapsed_ms, gaze_total)
        untracked_ms = max(0, tracking_total - gaze_total)
        samples = a.gaze_valid_samples + a.gaze_missing_samples
        pct = lambda value: round(value / tracking_total * 100, 1) if tracking_total else None
        try:
            visit_durations = json.loads(a.visit_durations or "[]")
        except (TypeError, ValueError, json.JSONDecodeError):
            visit_durations = []
        if not isinstance(visit_durations, list) or not visit_durations:
            visit_durations = [a.elapsed_seconds or 0]
        return {
            "question_no": a.question_no, "selected": a.selected, "confidence": a.confidence,
            "correct": a.correct, "bookmarked": a.bookmarked, "elapsed_seconds": a.elapsed_seconds,
            "revisit_count": a.revisit_count or 0, "visit_durations": visit_durations[:3],
            "attention": a.attention, "type": QUESTIONS[a.question_no-1]["type"],
            "gaze": {
                "passage_ms": a.gaze_passage_ms, "choices_ms": a.gaze_choices_ms,
                "other_ms": a.gaze_other_ms, "valid_samples": a.gaze_valid_samples,
                "missing_samples": a.gaze_missing_samples, "passage_pct": pct(a.gaze_passage_ms),
                "choices_pct": pct(a.gaze_choices_ms), "other_pct": pct(a.gaze_other_ms),
                "untracked_ms": untracked_ms, "untracked_pct": pct(untracked_ms),
                "missing_pct": round(a.gaze_missing_samples / samples * 100, 1) if samples else None,
            },
        }
    return {"id": attempt.id, "exam_name": attempt.exam_name, "score": attempt.score, "correct_count": attempt.correct_count, "total": len(QUESTIONS), "elapsed_seconds": attempt.elapsed_seconds, "created_at": attempt.created_at.isoformat(), "feedback": attempt.feedback, "answers": [answer_data(a) for a in answers]}


@app.get("/api/attempts")
@login_required
def attempts():
    rows = Attempt.query.filter_by(user_id=session["user_id"]).order_by(Attempt.created_at.desc()).all()
    return jsonify([attempt_json(a) for a in rows])


@app.get("/api/attempts/<int:attempt_id>")
@login_required
def attempt_detail(attempt_id):
    row = Attempt.query.filter_by(id=attempt_id, user_id=session["user_id"]).first_or_404()
    return jsonify(attempt_json(row))


@app.put("/api/attempts/<int:attempt_id>/feedback")
@login_required
def feedback(attempt_id):
    row = Attempt.query.filter_by(id=attempt_id, user_id=session["user_id"]).first_or_404()
    row.feedback = request.get_json().get("feedback", "")[:255]
    db.session.commit()
    return jsonify({"ok": True})


@app.get("/api/saved")
@login_required
def saved():
    rows = (db.session.query(Answer, Attempt).join(Attempt).filter(Attempt.user_id == session["user_id"], Answer.bookmarked.is_(True)).order_by(Attempt.created_at.desc()).all())
    return jsonify([{"attempt_id": at.id, "exam_name": at.exam_name, "question_no": ans.question_no, "type": QUESTIONS[ans.question_no-1]["type"], "correct": ans.correct, "confidence": ans.confidence} for ans, at in rows])


with app.app_context():
    db.create_all()
    # MVP용 경량 마이그레이션: 기존 로컬 DB에도 시선 요약 열을 추가한다.
    from sqlalchemy import inspect, text
    columns = {c["name"] for c in inspect(db.engine).get_columns("answer")}
    integer_columns = ("gaze_passage_ms", "gaze_choices_ms", "gaze_other_ms", "gaze_valid_samples", "gaze_missing_samples", "revisit_count")
    for name in integer_columns:
        if name not in columns:
            with db.engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE answer ADD COLUMN {name} INTEGER DEFAULT 0"))
    if "visit_durations" not in columns:
        with db.engine.begin() as conn:
            conn.execute(text("ALTER TABLE answer ADD COLUMN visit_durations TEXT"))


if __name__ == "__main__":
    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "false").lower() == "true",
    )

