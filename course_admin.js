
(() => {
  "use strict";
  const BASE = "https://math-mini-check.onrender.com";
  let courses = [];
  let preview = null;
  const $ = id => document.getElementById(id);

  function make(tag, label, style) {
    const el = document.createElement(tag);
    if (label !== undefined) el.textContent = label;
    if (style) Object.assign(el.style, style);
    return el;
  }

  function option(value, label) {
    const el = make("option", label);
    el.value = value;
    return el;
  }

  function mark(el, message, error = false) {
    el.textContent = message;
    el.style.color = error ? "#b63e45" : "#278645";
  }

  async function api(path, body) {
    const response = await fetch(BASE + path, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "בקשה נכשלה");
    return result;
  }

  function teacherPassword() {
    return $("teacher_password")?.value?.trim() || "";
  }

  function applyCourseList() {
    const studentSelect = $("course_select");
    const teacherSelect = $("course_filter");

    for (const sel of [studentSelect, teacherSelect]) {
      if (!sel) continue;
      const chosen = sel.value;
      const oldOptions = Array.from(sel.options)
        .map(x => [x.value, x.textContent]);

      sel.replaceChildren(
        ...courses.map(c => option(c.course_id, c.display_name))
      );

      if (teacherSelect === sel)
        sel.append(option("ALL", "כל המקצועות"));

      if (chosen && !Array.from(sel.options)
          .some(x => x.value === chosen)) {
        const prior = oldOptions.find(x => x[0] === chosen);
        sel.append(option(chosen, prior?.[1] || chosen));
      }

      if (chosen) sel.value = chosen;
    }

    try {
      if (typeof COURSE_LABELS === "object" &&
          COURSE_LABELS !== null) {
        courses.forEach(c => {
          COURSE_LABELS[c.course_id] = c.display_name;
        });
      }
    } catch (_) {}
  }

  function setCourses(newCourses) {
    courses = newCourses.filter(c =>
      /^[A-Z][A-Z0-9_-]{1,23}$/.test(c.course_id)
    );
    applyCourseList();

    const selector = $("delete_course_select");
    if (selector) {
      const previous = selector.value;
      selector.replaceChildren(
        ...courses.map(c => option(c.course_id, c.display_name))
      );
      if (courses.some(c => c.course_id === previous))
        selector.value = previous;
    }
  }

  async function loadCourses() {
    const response = await fetch(BASE + "/courses");
    if (!response.ok) throw new Error("לא ניתן לטעון קורסים");
    const result = await response.json();
    if (!Array.isArray(result.courses))
      throw new Error("רשימת הקורסים אינה זמינה");
    setCourses(result.courses);
  }

  function insertAdminTools() {
    const target = $("teacher_controls");
    if (!target) return;

    const panel = make("section", undefined, {
      background: "#fffefa",
      padding: "22px",
      marginTop: "20px",
      border: "1px solid #d7e5ec",
      borderRadius: "16px"
    });

    panel.append(make("h3", "ניהול קורסים ומחיקת עבודות"));

    const code = make("input");
    code.placeholder = "קוד קורס באנגלית, למשל ALGEBRA4";

    const name = make("input");
    name.placeholder = "שם הקורס בעברית";

    const create = make("button", "יצירת קורס חדש");
    const createStatus = make("p");

    const wrap = make("div", undefined, {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: "10px",
      margin: "10px 0"
    });

    wrap.append(code, name);

    panel.append(
      make("h4", "יצירת קורס חדש"),
      wrap,
      create,
      createStatus
    );

    panel.append(
      make("hr"),
      make("h4", "מחיקת עבודות בקורס")
    );

    const selectCourse = make("select");
    const selectQuiz = make("select");

    selectCourse.id = "delete_course_select";
    selectQuiz.append(option("ALL", "כל התרגולים בקורס"));

    for (let i = 1; i <= 30; i++)
      selectQuiz.append(option(String(i), "תרגול " + i));

    const picker = make("div", undefined, {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: "10px",
      margin: "12px 0"
    });

    picker.append(selectCourse, selectQuiz);

    const previewButton = make(
      "button", "בדיקת מספר העבודות למחיקה"
    );

    const deleteButton = make("button", "מחיקת עבודות", {
      marginTop: "8px",
      background: "#b63e45"
    });

    deleteButton.disabled = true;

    const deleteStatus = make("p");

    panel.append(
      picker, previewButton, deleteButton, deleteStatus
    );


    // Full reset is separate from ordinary course-scoped work deletion.
    const resetSection = make("details", undefined, {
      marginTop: "24px", padding: "13px", border: "1px solid #edc5c5",
      borderRadius: "10px"
    });
    resetSection.append(make("summary", "איפוס כל העבודות והתלמידים", {
      color: "#9c3037", fontWeight: "bold", cursor: "pointer"
    }));
    resetSection.append(make("p",
      "מחיקה לצמיתות של כל ההגשות, הציונים והרשמות התלמידים בכל הקורסים. הקורסים וקובצי השאלות נשמרים. יש לבצע לפני פתיחת ההגשה לתלמידים."
    ));
    const resetPreview = make("button", "בדיקת מספר העבודות והתלמידים לאיפוס");
    const resetExecute = make("button", "איפוס כל העבודות והתלמידים", {
      background: "#b63e45", marginTop: "8px"
    });
    resetExecute.disabled = true;
    const resetStatus = make("p");
    resetStatus.setAttribute("role", "status");
    resetSection.append(resetPreview, resetExecute, resetStatus);
    panel.append(resetSection);
    let resetSnapshot = null;
    resetPreview.onclick = async () => {
      resetSnapshot = null;
      resetExecute.disabled = true;
      resetPreview.disabled = true;
      try {
        const result = await api("/teacher/reset-classroom", {
          teacher_password: teacherPassword(), action: "preview"
        });
        resetSnapshot = result;
        mark(resetStatus, "עבודות: " + result.work_count +
          " | תלמידים: " + result.student_count +
          " | בדיקות פעילות: " + result.in_progress);
        resetExecute.disabled = !!result.in_progress ||
          (result.work_count === 0 && result.registration_count === 0);
      } catch (error) {
        mark(resetStatus, error.message, true);
      } finally {
        resetPreview.disabled = false;
      }
    };
    resetExecute.onclick = async () => {
      if (!resetSnapshot) return;
      const typed = window.prompt(
        "מחיקה לצמיתות של " + resetSnapshot.work_count + " עבודות ו-" +
        resetSnapshot.student_count +
        " תלמידים. הקודים וה-PIN הישנים יפסיקו לפעול. להמשך הקלידו RESET ALL",
        ""
      );
      if (typed !== "RESET ALL") return;
      resetExecute.disabled = true;
      resetPreview.disabled = true;
      try {
        const result = await api("/teacher/reset-classroom", {
          teacher_password: teacherPassword(), action: "reset",
          snapshot: resetSnapshot.snapshot, confirmation: typed
        });
        mark(resetStatus, "האיפוס הושלם: נמחקו " + result.deleted_works +
          " עבודות ו-" + result.deleted_students +
          " תלמידים. הקורסים וקובצי השאלות נשמרו. רעננו את הדף.");
      } catch (error) {
        mark(resetStatus, error.message, true);
      } finally {
        resetSnapshot = null;
        resetPreview.disabled = false;
      }
    };

    target.append(panel);

    create.onclick = async () => {
      const id = code.value.trim().toUpperCase();
      const label = name.value.trim();

      if (!/^[A-Z][A-Z0-9_-]{1,23}$/.test(id) ||
          label.length < 4) {
        mark(createStatus, "יש להזין קוד ושם קורס תקינים", true);
        return;
      }

      create.disabled = true;

      try {
        await api("/teacher/courses/manage", {
          teacher_password: teacherPassword(),
          course_id: id,
          display_name: label
        });

        await loadCourses();
        mark(createStatus, "הקורס נוצר בהצלחה");
        code.value = "";
        name.value = "";
      } catch (error) {
        mark(createStatus, "שגיאה: " + error.message, true);
      } finally {
        create.disabled = false;
      }
    };

    function invalidatePreview() {
      preview = null;
      deleteButton.disabled = true;
      mark(deleteStatus, "");
    }

    selectCourse.onchange = invalidatePreview;
    selectQuiz.onchange = invalidatePreview;

    previewButton.onclick = async () => {
      previewButton.disabled = true;

      try {
        const course_id = selectCourse.value;
        const quiz_id = selectQuiz.value;

        const result = await api(
          "/teacher/submissions/manage", {
            action: "preview",
            teacher_password: teacherPassword(),
            course_id,
            quiz_id
          }
        );

        preview = {...result, course_id, quiz_id};
        deleteButton.disabled = result.count === 0;

        mark(deleteStatus,
          "נמצאו " + result.count +
          " עבודות למחיקה. נתוני התלמידים נשמרים."
        );
      } catch (error) {
        invalidatePreview();
        mark(deleteStatus, error.message, true);
      } finally {
        previewButton.disabled = false;
      }
    };

    deleteButton.onclick = async () => {
      if (!preview || preview.count === 0) return;

      const target = preview.course_id + "/" + preview.quiz_id;

      if (!window.confirm(
        "למחוק לצמיתות " + preview.count +
        " עבודות עבור " + target + "?"
      )) return;

      const typed = window.prompt(
        "לאישור המחיקה הקלידו: DELETE " + target,
        ""
      );

      if (typed !== "DELETE " + target) {
        mark(deleteStatus, "המחיקה בוטלה", true);
        return;
      }

      deleteButton.disabled = true;

      try {
        const result = await api(
          "/teacher/submissions/manage", {
            action: "delete",
            teacher_password: teacherPassword(),
            course_id: preview.course_id,
            quiz_id: preview.quiz_id,
            expected_count: preview.count,
            confirmation: "DELETE " + target
          }
        );

        mark(deleteStatus,
          "נמחקו " + result.deleted + " עבודות. " +
          (result.warnings || []).join("; ")
        );
        preview = null;
      } catch (error) {
        mark(deleteStatus, "שגיאה: " + error.message, true);
        preview = null;
      }
    };
  }


  function insertStudentImport() {
    const target = $("students_card");
    if (!target || $("bulk_student_import")) return;
    const panel = make("section", undefined, {
      marginTop: "18px", padding: "15px",
      border: "1px solid #d7e5ec", borderRadius: "12px"
    });
    panel.id = "bulk_student_import";
    const file = make("input");
    file.type = "file";
    file.accept = ".xlsx";
    file.setAttribute("aria-label", "קובץ Excel עם תלמידים");
    const check = make("button", "בדיקת קובץ Excel");
    const apply = make("button", "ייבוא תלמידים");
    check.type = apply.type = "button";
    apply.disabled = check.disabled = true;
    apply.style.background = "#278645";
    const status = make("p");
    status.setAttribute("role", "status");
    let verified = null;
    let busy = false;
    const reset = () => {
      verified = null;
      apply.disabled = true;
      status.textContent = "";
      check.disabled = busy || !file.files.length;
    };
    file.addEventListener("change", reset);
    async function submit(action) {
      if (busy || !file.files.length) return;
      const pass = teacherPassword();
      if (!pass) { mark(status, "יש להיכנס כמורה", true); return; }
      const chosen = file.files[0];
      if (chosen.size > 1024 * 1024) {
        mark(status, "גודל הקובץ המרבי הוא 1 MB", true);
        return;
      }
      busy = true;
      check.disabled = apply.disabled = file.disabled = true;
      mark(status, "טוען...");
      try {
        const form = new FormData();
        form.append("teacher_password", pass);
        form.append("action", action);
        form.append("file", chosen);
        if (action === "import") form.append("preview_token", verified.preview_token);
        const response = await fetch(BASE + "/teacher/students/import.xlsx", {method: "POST", body: form});
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "לא ניתן לייבא כעת. נסו לרענן את הדף.");
        if (action === "preview") {
          verified = result;
          mark(status, "בקובץ " + result.total + " תלמידים; חדשים: " + result.new_count +
            "; קיימים (לא ישתנו): " + result.existing_count + ".");
        } else {
          verified = null;
          mark(status, "הייבוא הושלם. נרשמו " + result.registered +
            " תלמידים. קיימים: " + result.existing_count + ".");
          $("load_students")?.click();
        }
      } catch (error) {
        verified = null;
        mark(status, error.message, true);
      } finally {
        busy = false;
        file.disabled = false;
        check.disabled = !file.files.length;
        apply.disabled = !verified || !verified.new_count;
      }
    }
    check.onclick = () => { verified = null; submit("preview"); };
    apply.onclick = () => {
      if (!verified || !verified.new_count || busy) return;
      if (window.confirm("לרשום " + verified.new_count + " תלמידים חדשים? קודים קיימים לא ישתנו.")) submit("import");
    };
    panel.append(make("h3", "ייבוא תלמידים מ-Excel"),
      make("p", "בחרו קובץ XLSX עם העמודות student_code ו-pin. קודים קיימים לא ישתנו."),
      file, check, apply, status);
    $("students_status").before(panel);
  }


  function insertExamStatus() {
    const target = $("protected_card");
    if (!target || $("exam_status_panel")) return;
    const panel = make("section", undefined, {
      marginTop: "18px", padding: "15px", border: "1px solid #d7e5ec",
      borderRadius: "12px"
    });
    panel.id = "exam_status_panel";
    const count = 10;
    const expectedCodes = Array.from({length: count}, (_, i) => `MATH-${i + 1}`);
    const button = make("button", `בדיקת קבצים לתרגולים 1–${count} (MATH)`);
    button.type = "button";
    const status = make("p");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const list = make("div");
    panel.append(make("h3", "בדיקת קבצים שהועלו"),
      make("p", "בדיקת קבצים והנחיות בדיקה עבור מתמטיקה במכינה. הבדיקה אינה משנה נתונים."),
      button, status, list);
    target.append(panel);

    const messages = {
      present: "קיים", missing: "חסר", empty: "קובץ ריק", unknown: "לא ניתן לבדוק"
    };
    button.onclick = async () => {
      const pass = teacherPassword();
      if (!pass) { mark(status, "יש להיכנס כמורה", true); return; }
      button.disabled = true;
      list.replaceChildren();
      status.textContent = "בודק...";
      try {
        const result = await api("/teacher/exams/status", {teacher_password: pass});
        if (!Array.isArray(result.exams) || result.exams.length !== count ||
            expectedCodes.some((code, i) => result.exams[i]?.exam_code !== code))
          throw new Error("תשובה לא מלאה מהשרת. יש להמתין לעדכון השרת ולנסות שוב.");
        let ready = 0;
        for (const exam of result.exams) {
          const good = exam.file_status === "present" && exam.rubric_status === "present";
          if (good) ready++;
          const card = make("div", undefined, {
            border: "1px solid #d7e5ec", borderRadius: "10px", padding: "10px",
            margin: "8px 0", background: good ? "#f1faf4" : "#fff7ed"
          });
          const title = make("strong", exam.exam_code);
          title.dir = "ltr";
          const file = make("div", "קובץ: " + (messages[exam.file_status] || "לא ידוע"));
          const rubric = make("div", "הנחיות בדיקה: " + (messages[exam.rubric_status] || "לא ידוע"));
          card.append(title, file, rubric);
          if (exam.file_name) {
            const details = [exam.file_name];
            if (Number.isFinite(exam.size_bytes))
              details.push(Math.max(1, Math.round(exam.size_bytes / 1024)) + " KB");
            const meta = make("small", details.join(" | "));
            meta.dir = "ltr";
            card.append(meta);
          }
          if (exam.other_files?.length)
            card.append(make("p", "יש קבצים נוספים; הבדיקה משתמשת בקובץ שמוצג כאן."));
          if (exam.view_url) {
            try {
              const url = new URL(exam.view_url);
              if (url.protocol === "https:") {
                const link = make("a", "פתיחת הקובץ", {display:"block", marginTop:"6px"});
                link.href = url.href;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                card.append(link);
              }
            } catch (_) {}
          }
          list.append(card);
        }
        mark(status, ready + ` מתוך ${count} תרגולים עם קובץ והנחיות בדיקה קיימים.`, ready !== count);
        list.append(make("p", "כדי לוודא שהקובץ כולל את הפתרונות ומחוון הניקוד, פתחו אותו ובדקו את תוכנו. הבדיקה אינה בודקת ציון או הפעלת AI.",
          {fontSize: "13px", color: "#526c7c"}));
      } catch (error) {
        mark(status, error.message, true);
      } finally {
        button.disabled = false;
      }
    };
  }

  insertAdminTools();
  insertStudentImport();
  insertExamStatus();
  loadCourses().catch(console.error);
})();
