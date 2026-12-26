
const supabaseClient = window.supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const loginError = document.getElementById("loginError");
const logoutBtn = document.getElementById("logoutBtn");
const refreshBtn = document.getElementById("refreshBtn");
const exportPdfBtn = document.getElementById("exportPdfBtn");

const chartInstances = {};
let latestResponses = [];

const questionTitles = [
  "A quien considera usted como nativo (Hijo) del municipio Francisco de Miranda",
  "Quien cree usted que dará el frente para resolver DEFINITIVAMENTE la grave problemática de servicios básicos que han afectado históricamente a Pariaguan",
  "Quien cree usted que tiene mayor rechazo social",
  "Quien cree usted que se caracterice por ser un oportunista",
  "De ser las elecciones este Domingo por quien usted votaría?",
  "Cuál de estos Aspirante usted creé que tenga sensibilidad humana a los principios valores y éticos?"
];

// FOTOGRAFÍAS DE LOS PARTICIPANTES.
// Los cinco participantes nuevos no tienen foto todavía.

const candidatePhotos = {
  "jackson davalillo": "11-jackson-davalillo.jpg",
  "carlos miranda": "01-carlos-miranda.jpg",
  "alirio cariman": "03-alirio-cariman.jpg",
  "adriana pacheco": "04-adriana-pacheco.jpg",
  "gudelio gamez": "05-gudelio-gamez.jpg",
  "tomas bello": "06-tomas-bello.jpg",
  "frank silva": "07-frank-silva.jpg",
  "kilbert salazar": "15-kilbert-salazar.jpg",
  "julio laya": "08-julio-laya.jpg",
  "angel vidal": "09-angel-vidal.jpg",
  "juan carlos villarroel": "10-juan-carlos-villarroel.jpg",
  "jesus mendoza": "02-jesus-mendoza.jpg",
  "karlene gonzalez": "12-karlene-gonzalez.jpg",
  "cheo silva": "13-cheo-silva.jpg",
  "miguel parra": "14-miguel-parra.jpg",
  "luis torres": "16-luis-torres.jpg",
  "lorenzo rondon": "17-lorenzo-rondon.jpg",
  "isnardo balza": "18-isnardo-balza.jpg",
  "rafael bravo": "19-rafael-bravo.jpg",
  "alejandro gamboa": "20-alejandro-gamboa.jpg",
  "zulay herbonniere": "21-zulay-herbonniere.jpg",
  "alican barrios": "22-alican-barrios.jpg",
  "amarilis noguera": "23-amarilis-noguera.jpg",
  "jose sotillo": "24-jose-sotillo.jpg",
  "arnoldo rondon": "25-arnoldo-rondon.jpg",
  "carlos gamboa": "26-carlos-gamboa.jpg",
  "juan ruiz": "27-juan-ruiz.jpg",
  "adrian marin": "28-adrian-marin.jpg",
  "wilfredo marin": "29-wilfredo-marin.jpg",
  "pedro romero": "30-pedro-romero.jpg",
  "lorena rondon": "31-lorena-rondon.jpg",

  // CINCO FOTOGRAFÍAS NUEVAS
  "angel vasquez": "angel-vasquez.jpg",
  "patricia perez": "patricia-perez.jpg",
  "luis lara": "luis-lara.jpg",
  "manuel osorio": "manuel-osorio.jpg",
  "natacha rondon": "natacha-rondon.jpg"
};

const chartColors = [
  "#2868c7",
  "#16a085",
  "#e6a23c",
  "#8e63ce",
  "#e05b69",
  "#299fbd",
  "#718096",
  "#d17a37"
];

function normalizeName(name) {
  return String(name)
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getCandidatePhoto(name) {
  const normalized = normalizeName(name);
  const match = Object.entries(candidatePhotos).find(
    ([candidate]) => normalizeName(candidate) === normalized
  );

  return match ? "fotos/" + match[1] : null;
}

// ETIQUETAS DE PORCENTAJES EN LAS GRÁFICAS

const percentageLabelsPlugin = {
  id: "percentageLabels",

  afterDatasetsDraw(chart) {
    const dataset = chart.data.datasets[0];
    const meta = chart.getDatasetMeta(0);

    if (!dataset || !meta) return;

    const total = dataset.data.reduce(
      (sum, value) => sum + value,
      0
    );

    const ctx = chart.ctx;

    ctx.save();
    ctx.font = "bold 11px Arial";
    ctx.fillStyle = "#263445";
    ctx.textBaseline = "middle";

    meta.data.forEach((bar, index) => {
      const value = dataset.data[index];

      const percentage = total
        ? (value / total * 100).toFixed(1) + "%"
        : "0%";

      const position = bar.getProps(["x", "y"], true);

      ctx.fillText(
        percentage,
        position.x + 7,
        position.y
      );
    });

    ctx.restore();
  }
};

// INICIO Y CIERRE DE SESIÓN

function showLogin() {
  loginSection.hidden = false;
  dashboardSection.hidden = true;
}

function showDashboard() {
  loginSection.hidden = true;
  dashboardSection.hidden = false;
}

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  loginError.textContent = "";
  loginBtn.disabled = true;
  loginBtn.textContent = "Ingresando...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    showDashboard();
    await loadDashboard();

  } catch (error) {
    loginError.textContent =
      "No se pudo iniciar sesión. Revisa el correo y la contraseña.";

    console.error(error);

  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Iniciar sesión";
  }
});

refreshBtn.addEventListener("click", async function() {
  await loadDashboard();
});

logoutBtn.addEventListener("click", async function() {
  logoutBtn.disabled = true;

  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    Object.values(chartInstances).forEach(chart => chart.destroy());

    for (const key in chartInstances) {
      delete chartInstances[key];
    }

    latestResponses = [];

    showLogin();
    loginForm.reset();
    loginError.textContent = "";

  } catch (error) {
    alert("No se pudo cerrar la sesión.");
    console.error(error);

  } finally {
    logoutBtn.disabled = false;
  }
});

// CONSULTAR TODAS LAS RESPUESTAS

async function getAllResponses() {
  let allResponses = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabaseClient
      .from("respuestas")
      .select(`
        fecha_respuesta,
        pregunta_1,
        pregunta_2,
        pregunta_3,
        pregunta_4,
        pregunta_5,
        pregunta_6,
        device_id
      `)
      .order("fecha_respuesta", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) throw error;

    allResponses = allResponses.concat(data);

    if (data.length < pageSize) break;

    from += pageSize;
  }

  return allResponses;
}

// TABLAS DE RESULTADOS DEL PANEL

function createSummaryTable(
  questionNumber,
  labels,
  values,
  total,
  totalRespondents
) {
  const container = document.getElementById(
    "summary" + questionNumber
  );

  container.replaceChildren();

  const totalInfo = document.createElement("p");
  totalInfo.className = "summary-total";
  totalInfo.textContent =
    "Total de encuestados: " +
    totalRespondents.toLocaleString("es-CO");
  container.appendChild(totalInfo);

  const answeredInfo = document.createElement("p");
  answeredInfo.className = "summary-answered";
  answeredInfo.textContent =
    "Respuestas recibidas: " +
    total.toLocaleString("es-CO");
  container.appendChild(answeredInfo);

  const unanswered = Math.max(0, totalRespondents - total);

  const unansweredInfo = document.createElement("p");
  unansweredInfo.className = "summary-unanswered";
  unansweredInfo.textContent =
    "Personas que no respondieron: " +
    unanswered.toLocaleString("es-CO");
  container.appendChild(unansweredInfo);

  const participation = totalRespondents > 0
    ? (total / totalRespondents * 100).toFixed(1)
    : "0.0";

  const participationInfo = document.createElement("p");
  participationInfo.className = "summary-participation";
  participationInfo.textContent =
    "Participación: " + participation + "%";
  container.appendChild(participationInfo);

  if (labels.length === 0) {
    const empty = document.createElement("p");
    empty.className = "summary-empty";
    empty.textContent =
      "Todavía no hay respuestas para esta pregunta.";
    container.appendChild(empty);
    return;
  }

  const table = document.createElement("table");
  table.className = "summary-table";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  ["Opción / candidato", "Respuestas", "Porcentaje"].forEach(title => {
    const th = document.createElement("th");
    th.textContent = title;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  labels.forEach((label, index) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    const candidateCell = document.createElement("div");
    candidateCell.className = "candidate-cell";

    const photoPath = getCandidatePhoto(label);

    if (photoPath) {
      const photo = document.createElement("img");
      photo.className = "candidate-photo";
      photo.src = photoPath;
      photo.alt = "Foto de " + label;
      photo.loading = "lazy";

      photo.onerror = function() {
        photo.remove();
      };

      candidateCell.appendChild(photo);
    }

    const name = document.createElement("span");
    name.className = "candidate-name";
    name.textContent = label;

    candidateCell.appendChild(name);
    nameCell.appendChild(candidateCell);

    const countCell = document.createElement("td");
    countCell.textContent =
      values[index].toLocaleString("es-CO");

    const percentageCell = document.createElement("td");

    const percentage = total
      ? (values[index] / total * 100).toFixed(1)
      : "0.0";

    percentageCell.textContent = percentage + "%";

    row.appendChild(nameCell);
    row.appendChild(countCell);
    row.appendChild(percentageCell);

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  container.appendChild(table);
}

// GRÁFICAS DE LAS SEIS PREGUNTAS

function createQuestionChart(questionNumber, responses) {
  const canvas = document.getElementById("chart" + questionNumber);

  if (!canvas) return;

  const field = "pregunta_" + questionNumber;
  const counts = {};

  responses.forEach(response => {
    const answer = response[field];

    if (answer && String(answer).trim() !== "") {
      counts[answer] = (counts[answer] || 0) + 1;
    }
  });

  const labels = Object.keys(counts).sort(
    (a, b) => counts[b] - counts[a]
  );

  const values = labels.map(label => counts[label]);

  const totalAnswers = values.reduce(
    (sum, value) => sum + value,
    0
  );

  createSummaryTable(
    questionNumber,
    labels,
    values,
    totalAnswers,
    responses.length
  );

  if (chartInstances[questionNumber]) {
    chartInstances[questionNumber].destroy();
    delete chartInstances[questionNumber];
  }

  if (labels.length === 0) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.height = "240px";

    if (canvas.parentElement) {
      canvas.parentElement.style.height = "240px";
    }

    return;
  }

  const chartHeight = Math.max(240, labels.length * 28);

  canvas.style.height = chartHeight + "px";

  if (canvas.parentElement) {
    canvas.parentElement.style.height = chartHeight + "px";
  }

  const maxValue = Math.max(...values);

  chartInstances[questionNumber] = new Chart(canvas, {
    type: "bar",

    data: {
      labels,

      datasets: [{
        label: "Respuestas",
        data: values,

        backgroundColor: labels.map(
          (_, index) => chartColors[index % chartColors.length]
        ),

        borderRadius: 5,
        barThickness: 16
      }]
    },

    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,

      layout: {
        padding: {
          right: 45
        }
      },

      plugins: {
        legend: {
          display: false
        },

        tooltip: {
          callbacks: {
            label: function(context) {
              const value = context.raw;

              const percentage = totalAnswers
                ? (value / totalAnswers * 100).toFixed(1)
                : "0.0";

              return (
                " " + value +
                " respuestas (" + percentage + "%)"
              );
            }
          }
        }
      },

      scales: {
        x: {
          beginAtZero: true,
          suggestedMax: maxValue * 1.25,
          ticks: {
            precision: 0
          }
        },

        y: {
          ticks: {
            autoSkip: false,
            font: {
              size: 11
            }
          }
        }
      }
    },

    plugins: [percentageLabelsPlugin]
  });
}

// CARGAR FOTOGRAFÍAS PARA EL PDF

function loadImageForPdf(path) {
  return new Promise(resolve => {
    if (!path) {
      resolve(null);
      return;
    }

    const img = new Image();

    img.onload = function() {
      try {
        const canvas = document.createElement("canvas");

        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);

        resolve(canvas.toDataURL("image/png"));

      } catch (error) {
        console.warn("Error convirtiendo fotografía:", path, error);
        resolve(null);
      }
    };

    img.onerror = function() {
      console.warn("No se encontró la fotografía:", path);
      resolve(null);
    };

    img.src = new URL(path, document.baseURI).href;
  });
}

// GENERAR INFORME PDF

async function exportPdf() {
  if (!exportPdfBtn) {
    alert("No se encontró el botón de exportación.");
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    alert("No se ha cargado la herramienta para crear PDF.");
    return;
  }

  if (!latestResponses.length) {
    alert("Todavía no hay respuestas para exportar.");
    return;
  }

  exportPdfBtn.disabled = true;
  exportPdfBtn.textContent = "Diseñando informe...";

  try {
    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const W = 210;
    const H = 297;
    const M = 15;
    const CONTENT = W - M * 2;

    const navy = [20, 36, 59];
    const blue = [40, 104, 199];
    const gold = [215, 182, 109];
    const dark = [38, 52, 69];
    const muted = [112, 124, 140];
    const pale = [239, 243, 248];
    const white = [255, 255, 255];

    const colors = [
      blue,
      [22, 160, 133],
      [230, 162, 60],
      [142, 99, 206],
      [224, 91, 105],
      [41, 159, 189],
      [113, 128, 150],
      [209, 122, 55]
    ];

    const generatedAt = new Date().toLocaleString("es-CO");

    function writeText(
      value,
      x,
      y,
      size = 10,
      color = dark,
      style = "normal",
      align = "left"
    ) {
      pdf.setFont("helvetica", style);
      pdf.setFontSize(size);
      pdf.setTextColor(...color);
      pdf.text(String(value), x, y, { align });
    }

    function footer(pageNumber) {
      pdf.setDrawColor(220, 226, 234);
      pdf.setLineWidth(0.3);
      pdf.line(M, 282, W - M, 282);

      writeText(
        "CONSULTA CIUDADANA INDEPENDIENTE",
        M, 289, 7, muted, "bold"
      );

      writeText(
        "Página " + pageNumber,
        W - M, 289, 7, muted, "normal", "right"
      );
    }

    function pageHeader(title, subtitle) {
      pdf.setFillColor(...navy);
      pdf.rect(0, 0, W, 49, "F");

      pdf.setFillColor(...gold);
      pdf.rect(0, 49, W, 1.5, "F");

      writeText(
        "INFORME EJECUTIVO · 2026",
        M, 12, 8, gold, "bold"
      );

      const titleLines = pdf.splitTextToSize(title, CONTENT - 2);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.setTextColor(...white);
      pdf.text(titleLines, M, 24);

      const subtitleY = Math.min(
        43,
        25 + titleLines.length * 6.5
      );

      writeText(
        subtitle,
        M, subtitleY, 7.5, [220, 229, 241]
      );
    }

    function drawPhotoPlaceholder(x, y, size, label) {
      pdf.setFillColor(...pale);
      pdf.roundedRect(x, y, size, size, 2, 2, "F");

      const initials = String(label)
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word[0] || "")
        .join("")
        .toUpperCase();

      writeText(
        initials || "—",
        x + size / 2,
        y + size / 2 + 1,
        9,
        muted,
        "bold",
        "center"
      );
    }

    async function drawCandidatePhoto(label, x, y, size) {
      const imageData = await loadImageForPdf(
        getCandidatePhoto(label)
      );

      if (imageData) {
        try {
          pdf.setFillColor(...pale);
          pdf.roundedRect(x, y, size, size, 2, 2, "F");

          pdf.addImage(
            imageData,
            "PNG",
            x,
            y,
            size,
            size
          );

          return;

        } catch (error) {
          console.warn("No se pudo insertar la foto:", label, error);
        }
      }

      drawPhotoPlaceholder(x, y, size, label);
    }

    function addContinuationPage(questionNumber, title) {
      footer(pdf.internal.getNumberOfPages());
      pdf.addPage();

      pageHeader(
        "Pregunta " + questionNumber + " · Continuación",
        title
      );

      writeText(
        "DISTRIBUCIÓN DE RESPUESTAS",
        M,
        65,
        9,
        navy,
        "bold"
      );

      pdf.setDrawColor(220, 226, 234);
      pdf.line(M, 69, W - M, 69);
    }

    // PORTADA

    pdf.setFillColor(...navy);
    pdf.rect(0, 0, W, H, "F");

    pdf.setFillColor(...gold);
    pdf.rect(0, 0, W, 3, "F");

    pdf.setDrawColor(70, 91, 119);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(12, 22, W - 24, 244, 4, 4, "S");

    writeText(
      "DOCUMENTO DE RESULTADOS",
      M + 5, 43, 9, gold, "bold"
    );

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(25);
    pdf.setTextColor(...white);
    pdf.text("CONSULTA", M + 5, 72);
    pdf.text("CIUDADANA", M + 5, 85);

    pdf.setFillColor(...gold);
    pdf.roundedRect(M + 5, 95, 48, 1.5, 0.5, 0.5, "F");

    writeText(
      "Resultados generales",
      M + 5, 111, 14, white, "bold"
    );

    writeText(
      "Municipio Francisco de Miranda",
      M + 5, 123, 10, [220, 229, 241]
    );

    writeText(
      "Pariaguán · Estado Anzoátegui",
      M + 5, 132, 10, [220, 229, 241]
    );

    pdf.setFillColor(35, 54, 81);
    pdf.roundedRect(M + 5, 151, CONTENT - 10, 42, 3, 3, "F");

    writeText(
      "TOTAL DE RESPUESTAS REGISTRADAS",
      M + 12, 163, 8, gold, "bold"
    );

    writeText(
      latestResponses.length.toLocaleString("es-CO"),
      M + 12, 183, 27, white, "bold"
    );

    writeText(
      "Fecha de generación: " + generatedAt,
      M + 5, 209, 9, white
    );

    const note = pdf.splitTextToSize(
      "Esta es una consulta ciudadana independiente y no oficial. " +
      "Los resultados corresponden únicamente a las respuestas registradas " +
      "y no representan una votación oficial ni necesariamente a toda la población.",
      CONTENT - 10
    );

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(220, 229, 241);
    pdf.text(note, M + 5, 229);

    pdf.setDrawColor(...gold);
    pdf.line(M + 5, 249, W - M - 5, 249);

    writeText(
      "POR UN PARIAGUÁN MEJOR",
      W / 2,
      258,
      11,
      gold,
      "bold",
      "center"
    );

    // PÁGINAS DE LAS SEIS PREGUNTAS

    for (let question = 1; question <= 6; question++) {
      pdf.addPage();

      const field = "pregunta_" + question;
      const counts = {};

      latestResponses.forEach(response => {
        const answer = response[field];

        if (answer && String(answer).trim()) {
          const label = String(answer).trim();
          counts[label] = (counts[label] || 0) + 1;
        }
      });

      const labels = Object.keys(counts).sort(
        (a, b) => counts[b] - counts[a]
      );

      const total = labels.reduce(
        (sum, label) => sum + counts[label],
        0
      );

      const participation = latestResponses.length
        ? total / latestResponses.length * 100
        : 0;

      const title = questionTitles[question - 1];

      pageHeader(
        title,
        "Resultados y distribución de respuestas"
      );

      // TARJETAS DE RESUMEN

      const cardY = 57;
      const cardW = (CONTENT - 6) / 2;

      pdf.setFillColor(...pale);
      pdf.roundedRect(M, cardY, cardW, 25, 3, 3, "F");

      pdf.roundedRect(
        M + cardW + 6,
        cardY,
        cardW,
        25,
        3,
        3,
        "F"
      );

      writeText(
        "ENCUESTADOS",
        M + 5, cardY + 8, 7, muted, "bold"
      );

      writeText(
        latestResponses.length.toLocaleString("es-CO"),
        M + 5, cardY + 19, 13, navy, "bold"
      );

      writeText(
        "RESPUESTAS RECIBIDAS",
        M + cardW + 11, cardY + 8, 7, muted, "bold"
      );

      writeText(
        total.toLocaleString("es-CO"),
        M + cardW + 11, cardY + 19, 13, navy, "bold"
      );

      // PARTICIPACIÓN

      writeText(
        "Participación de esta pregunta: " +
        participation.toFixed(1) + "%",
        M, 95, 9, dark, "bold"
      );

      pdf.setFillColor(...pale);
      pdf.roundedRect(M, 100, CONTENT, 3.5, 1.5, 1.5, "F");

      if (participation > 0) {
        pdf.setFillColor(...blue);

        pdf.roundedRect(
          M,
          100,
          CONTENT * participation / 100,
          3.5,
          1.5,
          1.5,
          "F"
        );
      }

      writeText(
        "DISTRIBUCIÓN DE RESPUESTAS",
        M, 116, 9, navy, "bold"
      );

      pdf.setDrawColor(220, 226, 234);
      pdf.line(M, 120, W - M, 120);

      // PAGINACIÓN AUTOMÁTICA

      const firstPageCapacity = 6;
      const continuationCapacity = 8;

      let currentY = 128;
      let candidatesOnPage = 0;
      let isFirstPage = true;

      const photoSize = 15;
      const rowHeight = 22;
      const nameX = M + 21;
      const barW = 112;
      const barH = 3.5;

      if (labels.length === 0) {
        writeText(
          "Todavía no hay respuestas para esta pregunta.",
          M,
          140,
          10,
          muted
        );
      }

      for (let i = 0; i < labels.length; i++) {
        const label = labels[i];
        const value = counts[label];
        const percentage = total ? value / total * 100 : 0;

        const pageCapacity = isFirstPage
          ? firstPageCapacity
          : continuationCapacity;

        if (candidatesOnPage >= pageCapacity) {
          addContinuationPage(question, title);

          currentY = 76;
          candidatesOnPage = 0;
          isFirstPage = false;
        }

        const y = currentY;

        await drawCandidatePhoto(
          label,
          M,
          y,
          photoSize
        );

        const nameWidth = 105;
        const nameLines = pdf.splitTextToSize(label, nameWidth);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9);
        pdf.setTextColor(...dark);

        pdf.text(nameLines.slice(0, 2), nameX, y + 5);

        writeText(
          value + (value === 1 ? " respuesta" : " respuestas"),
          nameX,
          y + 12,
          7,
          muted
        );

        const barY = y + 17;

        pdf.setFillColor(...pale);
        pdf.roundedRect(
          nameX,
          barY,
          barW,
          barH,
          1.5,
          1.5,
          "F"
        );

        if (percentage > 0) {
          pdf.setFillColor(...colors[i % colors.length]);

          pdf.roundedRect(
            nameX,
            barY,
            Math.max(1, barW * percentage / 100),
            barH,
            1.5,
            1.5,
            "F"
          );
        }

        writeText(
          percentage.toFixed(1) + "%",
          W - M,
          y + 5,
          9,
          navy,
          "bold",
          "right"
        );

        currentY += rowHeight;
        candidatesOnPage++;
      }

      // RESUMEN FINAL DE LA PREGUNTA

      const unanswered = Math.max(
        0,
        latestResponses.length - total
      );

      if (currentY + 22 > 273) {
        addContinuationPage(question, title);
        currentY = 78;
      }

      const summaryY = currentY + 2;

      pdf.setFillColor(...pale);
      pdf.roundedRect(
        M,
        summaryY,
        CONTENT,
        17,
        2,
        2,
        "F"
      );

      writeText(
        "Sin respuesta: " + unanswered.toLocaleString("es-CO"),
        M + 5,
        summaryY + 10.5,
        8,
        muted,
        "bold"
      );

      writeText(
        "Respondieron: " + total.toLocaleString("es-CO"),
        W - M - 5,
        summaryY + 10.5,
        8,
        navy,
        "bold",
        "right"
      );

      footer(pdf.internal.getNumberOfPages());
    }

    pdf.save("informe-consulta-ciudadana.pdf");

  } catch (error) {
    console.error("Error al exportar PDF:", error);

    alert(
      "No se pudo generar el PDF. " +
      "Revisa la consola para identificar el error."
    );

  } finally {
    exportPdfBtn.disabled = false;
    exportPdfBtn.textContent = "Descargar informe PDF";
  }
}

// BOTÓN DE EXPORTACIÓN

if (exportPdfBtn) {
  exportPdfBtn.addEventListener("click", exportPdf);
}

// AUDITORÍA DE IDENTIFICADORES ANÓNIMOS DE NAVEGADOR

function renderDeviceAudit(responses) {
  let section = document.getElementById("deviceAuditSection");

  if (!section) {
    section = document.createElement("section");
    section.id = "deviceAuditSection";
    section.style.cssText =
      "background:#fff;border-radius:13px;padding:18px;margin:0 0 22px;" +
      "box-shadow:0 3px 15px #17243b0c;min-width:0;";

    const heading = document.createElement("h3");
    heading.textContent = "Auditoría de dispositivos";
    heading.style.cssText = "margin:0 0 6px;font-size:17px;color:#20324f;";

    const description = document.createElement("p");
    description.textContent =
      "Código aleatorio guardado en el navegador para ayudar a detectar participaciones repetidas. " +
      "No identifica por sí solo a una persona ni garantiza reconocer el mismo equipo si cambia de navegador o se borra el almacenamiento.";
    description.style.cssText =
      "margin:0 0 15px;color:#64748b;font-size:12px;line-height:1.5;";

    const stats = document.createElement("div");
    stats.id = "deviceAuditStats";
    stats.style.cssText =
      "display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:16px;";

    const details = document.createElement("div");
    details.id = "deviceAuditDetails";

    section.append(heading, description, stats, details);

    const status = document.getElementById("lastUpdate");
    const charts = document.querySelector(".charts-grid");
    if (status && status.parentNode) {
      status.parentNode.insertBefore(section, charts || status.nextSibling);
    }
  }

  const validRows = responses.filter(row =>
    typeof row.device_id === "string" && row.device_id.trim() !== ""
  );
  const missingCount = responses.length - validRows.length;
  const counts = new Map();

  validRows.forEach(row => {
    const id = row.device_id.trim();
    counts.set(id, (counts.get(id) || 0) + 1);
  });

  const repeated = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1]);

  const stats = document.getElementById("deviceAuditStats");
  stats.replaceChildren();

  const statItems = [
    ["Registros con ID", validRows.length],
    ["Registros antiguos sin ID", missingCount],
    ["IDs repetidos", repeated.length]
  ];

  statItems.forEach(([label, value]) => {
    const card = document.createElement("div");
    card.style.cssText =
      "background:#f2f5fa;border-radius:10px;padding:13px;min-width:0;";
    const caption = document.createElement("div");
    caption.textContent = label;
    caption.style.cssText = "font-size:12px;color:#64748b;";
    const number = document.createElement("strong");
    number.textContent = Number(value).toLocaleString("es-CO");
    number.style.cssText =
      "display:block;margin-top:6px;font-size:23px;color:#20324f;overflow-wrap:anywhere;";
    card.append(caption, number);
    stats.appendChild(card);
  });

  const details = document.getElementById("deviceAuditDetails");
  details.replaceChildren();

  const duplicateTitle = document.createElement("h4");
  duplicateTitle.textContent = "Identificadores repetidos";
  duplicateTitle.style.cssText = "margin:12px 0 8px;font-size:14px;color:#334155;";
  details.appendChild(duplicateTitle);

  if (repeated.length === 0) {
    const none = document.createElement("p");
    none.textContent = "No se encontraron identificadores repetidos.";
    none.style.cssText = "margin:0;color:#16805f;font-size:12px;";
    details.appendChild(none);
  } else {
    const duplicateTable = document.createElement("div");
    duplicateTable.style.cssText = "width:100%;overflow-x:auto;";
    const table = document.createElement("table");
    table.style.cssText =
      "width:100%;border-collapse:collapse;font-size:12px;text-align:left;";
    const thead = document.createElement("thead");
    const header = document.createElement("tr");

    ["ID de navegador", "Registros"].forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      th.style.cssText =
        "padding:9px;background:#f0f4fa;color:#475569;border-bottom:1px solid #e7edf5;";
      header.appendChild(th);
    });

    thead.appendChild(header);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    repeated.forEach(([id, count]) => {
      const row = document.createElement("tr");
      const idCell = document.createElement("td");
      idCell.textContent = id;
      idCell.style.cssText =
        "padding:9px;border-bottom:1px solid #e7edf5;overflow-wrap:anywhere;";
      const countCell = document.createElement("td");
      countCell.textContent = String(count);
      countCell.style.cssText = "padding:9px;border-bottom:1px solid #e7edf5;";
      row.append(idCell, countCell);
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    duplicateTable.appendChild(table);
    details.appendChild(duplicateTable);
  }

  const recentTitle = document.createElement("h4");
  recentTitle.textContent = "Últimos 30 registros con identificador";
  recentTitle.style.cssText = "margin:18px 0 8px;font-size:14px;color:#334155;";
  details.appendChild(recentTitle);

  const recentRows = validRows.slice(0, 30);
  if (recentRows.length === 0) {
    const none = document.createElement("p");
    none.textContent =
      "Todavía no hay registros con ID. Los registros anteriores a la activación aparecen como antiguos sin ID.";
    none.style.cssText = "margin:0;color:#64748b;font-size:12px;line-height:1.5;";
    details.appendChild(none);
  } else {
    const recentWrap = document.createElement("div");
    recentWrap.style.cssText = "width:100%;overflow-x:auto;";
    const table = document.createElement("table");
    table.style.cssText =
      "width:100%;border-collapse:collapse;font-size:12px;text-align:left;";
    const thead = document.createElement("thead");
    const header = document.createElement("tr");

    ["Fecha", "ID de navegador"].forEach(label => {
      const th = document.createElement("th");
      th.textContent = label;
      th.style.cssText =
        "padding:9px;background:#f0f4fa;color:#475569;border-bottom:1px solid #e7edf5;";
      header.appendChild(th);
    });

    thead.appendChild(header);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    recentRows.forEach(item => {
      const row = document.createElement("tr");
      const dateCell = document.createElement("td");
      const date = item.fecha_respuesta ? new Date(item.fecha_respuesta) : null;
      dateCell.textContent =
        date && !Number.isNaN(date.getTime())
          ? date.toLocaleString("es-CO")
          : "Sin fecha";
      dateCell.style.cssText =
        "padding:9px;border-bottom:1px solid #e7edf5;white-space:nowrap;";
      const idCell = document.createElement("td");
      idCell.textContent = item.device_id;
      idCell.style.cssText =
        "padding:9px;border-bottom:1px solid #e7edf5;overflow-wrap:anywhere;";
      row.append(dateCell, idCell);
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    recentWrap.appendChild(table);
    details.appendChild(recentWrap);
  }
}

// CARGAR ESTADÍSTICAS DEL PANEL

async function loadDashboard() {
  const totalElement = document.getElementById("totalResponses");
  const updateElement = document.getElementById("lastUpdate");

  totalElement.textContent = "...";
  updateElement.textContent = "Actualizando resultados...";

  refreshBtn.disabled = true;
  refreshBtn.textContent = "Actualizando...";

  try {
    const responses = await getAllResponses();

    latestResponses = responses;
    renderDeviceAudit(responses);

    totalElement.textContent =
      responses.length.toLocaleString("es-CO");

    const panelUpdate = new Date().toLocaleString("es-CO");

    if (responses.length > 0) {
      const latestDate = responses
        .map(response => response.fecha_respuesta)
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a))[0];

      updateElement.textContent =
        "Última respuesta: " +
        new Date(latestDate).toLocaleString("es-CO") +
        " | Panel actualizado: " + panelUpdate;

    } else {
      updateElement.textContent =
        "Todavía no hay respuestas registradas. " +
        "Panel actualizado: " + panelUpdate;
    }

    for (let i = 1; i <= 6; i++) {
      createQuestionChart(i, responses);
    }

  } catch (error) {
    console.error("Error cargando resultados:", error);

    totalElement.textContent = "—";

    updateElement.textContent =
      "No se pudieron cargar los resultados. " +
      "Verifica los permisos de Supabase.";

  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = "↻ Actualizar resultados";
  }
}

// COMPROBAR SESIÓN

async function checkSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session) {
      showDashboard();
      await loadDashboard();
    } else {
      showLogin();
    }

  } catch (error) {
    console.error("Error comprobando sesión:", error);
    showLogin();
  }
}

// VIGILAR CAMBIOS DE SESIÓN

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || !session) {
    showLogin();
  }
});

// VERIFICAR CONEXIONES

if (
  !window.SUPABASE_URL ||
  !window.SUPABASE_ANON_KEY ||
  !window.supabase ||
  typeof Chart === "undefined"
) {
  alert(
    "Falta cargar Supabase o Chart.js. " +
    "Revisa la conexión y los archivos del proyecto."
  );
} else {
  checkSession();
}
