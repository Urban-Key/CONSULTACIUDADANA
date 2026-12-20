
"use strict";

const opciones = [
  "Candidato 1",
  "Candidato 2",
  "Candidato 3",
  "Candidato 4",
  "Candidato 5",
  "Candidato 6",
  "Candidato 7",
  "Ninguno",
  "No sabe / No responde"
];

const colores = [
  "#4e9cff",
  "#31c48d",
  "#f5b942",
  "#a78bfa",
  "#f87171",
  "#22c1c3",
  "#fb923c",
  "#94a3b8",
  "#64748b"
];

const preguntas = [
  { id: "chart1", legend: "legend1" },
  { id: "chart2", legend: "legend2" },
  { id: "chart3", legend: "legend3" },
  { id: "chart4", legend: "legend4" },
  { id: "chart5", legend: "legend5" },
  { id: "chart6", legend: "legend6" }
];

document.getElementById("totalResponses").textContent = "0";
document.getElementById("lastUpdate").textContent = "Pendiente";

preguntas.forEach(function(pregunta) {
  const canvas = document.getElementById(pregunta.id);
  const mensaje = document.getElementById(pregunta.legend);

  if (!canvas || !mensaje) return;

  if (typeof Chart === "undefined") {
    mensaje.textContent = "No se pudo cargar Chart.js. Comprueba tu conexión a internet.";
    return;
  }

  new Chart(canvas, {
    type: "bar",

    data: {
      labels: opciones,
      datasets: [{
        label: "Respuestas",
        data: [0, 0, 0, 0, 0, 0, 0, 0, 0],
        backgroundColor: colores,
        borderRadius: 6,
        barThickness: 15
      }]
    },

    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,

      plugins: {
        legend: {
          display: false
        },

        tooltip: {
          callbacks: {
            label: function(context) {
              return "Respuestas: " + context.raw;
            }
          }
        }
      },

      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            precision: 0,
            color: "#aab8ca"
          },
          grid: {
            color: "#34445c"
          }
        },

        y: {
          ticks: {
            color: "#f4f7fb",
            font: {
              size: 11
            }
          },
          grid: {
            display: false
          }
        }
      }
    }
  });

  mensaje.textContent = "Gráfico de prueba. Pendiente de recibir respuestas de Tally.";
});

