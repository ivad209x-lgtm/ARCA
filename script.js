
// ============================================================
// ARCA - SCRIPT PRINCIPAL
// Firebase + Navegação + Sensores + Histórico diário
// Sem modo demonstração e sem leituras simuladas
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    signInAnonymously
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getDatabase,
    ref,
    onValue
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js";


// ============================================================
// 1. FIREBASE
// ============================================================

const firebaseConfig = {
    apiKey: "AIzaSyC1lmcq28WPLftAEyXlXQx77kchGn_kuT0",
    authDomain: "projeto-arca-16555.firebaseapp.com",
    databaseURL: "https://projeto-arca-16555-default-rtdb.firebaseio.com",
    projectId: "projeto-arca-16555",
    storageBucket: "projeto-arca-16555.firebasestorage.app",
    messagingSenderId: "31949635862",
    appId: "1:31949635862:web:89fce6b849c33f3cdd1037"
};

const firebaseApp = initializeApp(firebaseConfig);
const database = getDatabase(firebaseApp);
const auth = getAuth(firebaseApp);

const sensoresRef = ref(database, "ARCA/sensores");
const firebaseConnectionRef = ref(database, ".info/connected");


// ============================================================
// 2. VARIÁVEIS GERAIS
// ============================================================

let firebaseConectado = false;
let lastTelemetry = null;
let ultimaAtualizacaoESP = null;

let historyUnsubscribe = null;
let currentDayKey = "";

const DEVICE_TIMEOUT = 15000;


// ============================================================
// 3. HISTÓRICO
// ============================================================

const history = {
    labels: [],
    timestamps: [],
    temperature: [],
    ph: [],
    turbidity: [],
    conductivity: []
};


// ============================================================
// 4. FUNÇÕES AUXILIARES
// ============================================================

function fmt(value, decimals = 1) {

    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return "--";
    }

    return Number(value).toLocaleString("pt-BR", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}


function setText(id, value) {

    document.querySelectorAll(`[id="${id}"]`).forEach(element => {
        element.textContent = value;
    });

}


function getDayKey() {

    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Manaus",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const year = parts.find(p => p.type === "year").value;
    const month = parts.find(p => p.type === "month").value;
    const day = parts.find(p => p.type === "day").value;

    return `${year}-${month}-${day}`;
}


function formatTime(timestamp) {

    return new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Manaus",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    }).format(new Date(timestamp));
}


function formatDateTime(timestamp) {

    if (!timestamp) return "--";

    return new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Manaus",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    }).format(new Date(timestamp));
}


function setStatus(id, text, online) {

    document.querySelectorAll(`[id="${id}"]`).forEach(element => {

        element.textContent = text;

        element.classList.remove("ok", "warn", "bad");

        element.classList.add(online ? "ok" : "warn");

    });

}


// ============================================================
// 5. STATUS FIREBASE E ESP32
// ============================================================

function setConnection(connected) {

    firebaseConectado = connected;

    const pill = document.querySelector(".topright .online");

    if (pill) {

        pill.textContent = connected
            ? "● FIREBASE CONECTADO"
            : "● FIREBASE DESCONECTADO";

        pill.classList.toggle("online", connected);

    }

    verificarStatusESP();
}


function verificarStatusESP() {

    const agora = Date.now();

    const online = Boolean(
        ultimaAtualizacaoESP &&
        agora - ultimaAtualizacaoESP <= DEVICE_TIMEOUT
    );

    if (online) {

        setText("espStatus", "● ESP32 TRANSMITINDO");

        setStatus("phReadStatus", "ATUALIZADA", true);
        setStatus("temperatureReadStatus", "ATUALIZADA", true);
        setStatus("turbidityReadStatus", "ATUALIZADA", true);
        setStatus("conductivityReadStatus", "ATUALIZADA", true);

    } else {

        setText("espStatus", "● ESP32 SEM TRANSMISSÃO");

        setStatus("phReadStatus", "ÚLTIMA LEITURA", false);
        setStatus("temperatureReadStatus", "ÚLTIMA LEITURA", false);
        setStatus("turbidityReadStatus", "ÚLTIMA LEITURA", false);
        setStatus("conductivityReadStatus", "ÚLTIMA LEITURA", false);

    }

    if (ultimaAtualizacaoESP) {
        setText("lastReadingTime", formatDateTime(ultimaAtualizacaoESP));
    } else {
        setText("lastReadingTime", "Nenhuma leitura registrada");
    }

}


// ============================================================
// 6. NAVEGAÇÃO
// ============================================================

function showPage(page) {

    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    const target = document.getElementById("page-" + page);

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll(".nav button[data-page]").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.page === page
        );

    });

    setText("crumb", page.toUpperCase());

    document.getElementById("side")?.classList.remove("open");

    setTimeout(() => {
        window.dispatchEvent(new Event("resize"));
    }, 100);

}

window.showPage = showPage;


document.querySelectorAll(".nav button[data-page]").forEach(button => {

    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });

});


// ============================================================
// 7. MENU MOBILE
// ============================================================

document.getElementById("hamb")?.addEventListener("click", () => {

    document.getElementById("side")?.classList.toggle("open");

});


// ============================================================
// 8. RELÓGIO
// ============================================================

function atualizarRelogio() {

    const clock = document.getElementById("clock");

    if (!clock) return;

    clock.textContent = new Date().toLocaleTimeString("pt-BR", {
        timeZone: "America/Manaus"
    });

}

atualizarRelogio();
setInterval(atualizarRelogio, 1000);


// ============================================================
// 9. NORMALIZAÇÃO DOS DADOS
// ============================================================

function normalizeTelemetry(data) {

    if (!data) return null;

    const sensores = data.sensores || data.water || data;
    const robo = data.robo || data.robot || {};
    const gps = data.gps || {};

    return {

        robot: {

            battery: robo.bateria ?? robo.battery,
            speed: robo.velocidade ?? robo.speed,
            internalTemp: robo.temperaturaInterna ?? robo.internalTemp,
            compartment: robo.compartimento ?? robo.compartment,
            mode: robo.modo ?? robo.mode

        },

        water: {

            temperature: sensores.temperatura ?? sensores.temperature,
            ph: sensores.ph,
            conductivity: sensores.condutividade ?? sensores.conductivity,
            turbidity:
                sensores.turbidez_ntu ??
                sensores.turbidez ??
                sensores.turbidity,

            timestamp:
                sensores.timestamp ??
                sensores.ultima_atualizacao

        },

        gps: {

            lat: gps.latitude ?? gps.lat,
            lon: gps.longitude ?? gps.lon,
            speed: gps.velocidade ?? gps.speed,
            distance: gps.distancia ?? gps.distance,
            satellites: gps.satelites ?? gps.satellites

        }

    };

}


// ============================================================
// 10. ATUALIZAÇÃO DOS DADOS NA INTERFACE
// ============================================================

function updateTelemetry(data) {

    const telemetry = normalizeTelemetry(data);

    if (!telemetry) return;

    lastTelemetry = telemetry;

    const robot = telemetry.robot || {};
    const water = telemetry.water || {};
    const gps = telemetry.gps || {};


    // BATERIA

    if (robot.battery !== undefined) {

        const value = fmt(robot.battery, 0) + "%";

        setText("batteryValue", value);
        setText("robotBattery", value);
        setText("topBattery", value);

    }


    // VELOCIDADE

    const speed = robot.speed ?? gps.speed;

    if (speed !== undefined) {

        const value = fmt(speed, 1) + " m/s";

        setText("gpsSpeedValue", value);
        setText("mapSpeed", value);

    }


    // TEMPERATURA INTERNA

    if (robot.internalTemp !== undefined) {

        setText("internalTemp", fmt(robot.internalTemp, 1) + " °C");

    }


    // COMPARTIMENTO

    if (robot.compartment !== undefined) {

        setText("compartmentValue", fmt(robot.compartment, 0) + "%");

    }


    // MODO

    if (robot.mode !== undefined) {

        setText("robotMode", String(robot.mode));

    }


    // TEMPERATURA DA ÁGUA

    if (water.temperature !== undefined) {

        const value = fmt(water.temperature, 1) + " °C";

        setText("temperatureValue", value);
        setText("temperatureTableValue", value);
        setText("temperatureWaterValue", value);

    }


    // pH

    if (water.ph !== undefined) {

        const value = fmt(water.ph, 2);

        setText("phValue", value);
        setText("phTableValue", value);
        setText("phWaterValue", value);

    }


    // CONDUTIVIDADE

    if (water.conductivity !== undefined) {

        const value = fmt(water.conductivity, 0) + " µS/cm";

        setText("conductivityValue", value);
        setText("conductivityWaterValue", value);
        setText("conductivityTableValue", value);

    }


    // TURBIDEZ

    if (water.turbidity !== undefined) {

        const value = fmt(water.turbidity, 1) + " NTU";

        setText("turbidityValue", value);
        setText("turbidityTableValue", value);
        setText("turbidityWaterValue", value);

    }


    // GPS

    if (gps.lat !== undefined) {

        const value = Number(gps.lat).toFixed(6);

        setText("latitudeValue", value);
        setText("mapLat", value);

    }

    if (gps.lon !== undefined) {

        const value = Number(gps.lon).toFixed(6);

        setText("longitudeValue", value);
        setText("mapLon", value);

    }

    if (gps.distance !== undefined) {

        const value = fmt(gps.distance, 2) + " km";

        setText("distanceValue", value);
        setText("mapDistance", value);

    }

    if (gps.satellites !== undefined) {

        setText("satellitesValue", String(gps.satellites));

    }


    // HORÁRIO DA ÚLTIMA LEITURA

    if (water.timestamp !== undefined && water.timestamp !== null) {

        let timestamp = Number(water.timestamp);

        // Compatibilidade caso o valor esteja em segundos.
        if (timestamp < 1000000000000) {
            timestamp *= 1000;
        }

        if (Number.isFinite(timestamp)) {
            ultimaAtualizacaoESP = timestamp;
        }

    }

    verificarStatusESP();

}


// ============================================================
// 11. CARREGAMENTO DO HISTÓRICO DIÁRIO
// ============================================================

function limparHistoricoLocal() {

    history.labels = [];
    history.timestamps = [];
    history.temperature = [];
    history.ph = [];
    history.turbidity = [];
    history.conductivity = [];

}


function carregarHistorico(snapshotData) {

    limparHistoricoLocal();

    if (!snapshotData) {
        atualizarGraficos();
        return;
    }

    const registros = Object.values(snapshotData);

    registros.sort((a, b) => {
        return Number(a.timestamp || 0) - Number(b.timestamp || 0);
    });

    registros.forEach(registro => {

        if (!registro || !registro.timestamp) return;

        const timestamp = Number(registro.timestamp);

        if (!Number.isFinite(timestamp)) return;

        history.timestamps.push(timestamp);
        history.labels.push(formatTime(timestamp));

        history.temperature.push(
            registro.temperatura ?? registro.temperature ?? null
        );

        history.ph.push(
            registro.ph ?? null
        );

        history.turbidity.push(
            registro.turbidez_ntu ??
            registro.turbidez ??
            registro.turbidity ??
            null
        );

        history.conductivity.push(
            registro.condutividade ??
            registro.conductivity ??
            null
        );

    });

    atualizarGraficos();

}


// ============================================================
// 12. LISTENER DO HISTÓRICO
// ============================================================

function iniciarHistoricoDiario() {

    const dayKey = getDayKey();

    if (dayKey === currentDayKey) return;

    currentDayKey = dayKey;

    if (historyUnsubscribe) {
        historyUnsubscribe();
        historyUnsubscribe = null;
    }

    limparHistoricoLocal();
    atualizarGraficos();

    const dailyHistoryRef = ref(
        database,
        `ARCA/historico/${dayKey}`
    );

    historyUnsubscribe = onValue(

        dailyHistoryRef,

        snapshot => {

            console.log("Histórico diário recebido:", dayKey);

            carregarHistorico(snapshot.val());

        },

        error => {

            console.error("Erro ao carregar histórico:", error);

        }

    );

}


// ============================================================
// 13. GRÁFICOS
// ============================================================

const charts = {};


function createChart(id, type, labels, data, label) {

    const canvas = document.getElementById(id);

    if (!canvas || typeof Chart === "undefined") {
        return null;
    }

    return new Chart(canvas, {

        type,

        data: {

            labels,

            datasets: [{

                label,
                data,

                tension: 0.25,
                borderWidth: 2,
                pointRadius: 2,
                pointHoverRadius: 5,
                fill: false,
                spanGaps: false

            }]

        },

        options: {

            responsive: true,
            maintainAspectRatio: false,
            animation: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            scales: {

                x: {

                    title: {
                        display: true,
                        text: "Horário de Manaus"
                    }

                },

                y: {
                    beginAtZero: false
                }

            },

            plugins: {

                legend: {
                    display: true
                },

                tooltip: {

                    callbacks: {

                        title: context => {
                            return "Horário: " + context[0].label;
                        }

                    }

                }

            }

        }

    });

}


// ============================================================
// 14. INICIALIZAÇÃO DOS GRÁFICOS
// ============================================================

function inicializarGraficos() {

    charts.main = createChart(
        "mainChart",
        "line",
        history.labels,
        history.temperature,
        "Temperatura (°C)"
    );

    charts.water = createChart(
        "waterChart",
        "line",
        history.labels,
        history.ph,
        "pH"
    );

    charts.report = createChart(
        "reportChart",
        "line",
        history.labels,
        history.ph,
        "pH"
    );

    charts.bar = createChart(
        "barChart",
        "bar",
        [],
        [],
        "Coleta"
    );

    charts.reportBar = createChart(
        "reportBar",
        "bar",
        [],
        [],
        "Coleta"
    );

    charts.donut = createChart(
        "donutChart",
        "doughnut",
        ["Plástico", "Orgânico", "Outros"],
        [0, 0, 0],
        "Resíduos"
    );

    atualizarGraficos();

}


// ============================================================
// 15. ATUALIZAÇÃO DOS GRÁFICOS
// ============================================================

function atualizarGraficos() {

    const chartMetric = document.getElementById("chartMetric")?.value;
    const waterMetric = document.getElementById("waterMetric")?.value;

    const metrics = {

        "Temperatura": {
            data: history.temperature,
            label: "Temperatura (°C)"
        },

        "pH": {
            data: history.ph,
            label: "pH"
        },

        "Turbidez": {
            data: history.turbidity,
            label: "Turbidez (NTU)"
        },

        "Condutividade": {
            data: history.conductivity,
            label: "Condutividade (µS/cm)"
        }

    };


    // DASHBOARD

    if (charts.main) {

        const selected = metrics[chartMetric] || metrics["Temperatura"];

        charts.main.data.labels = history.labels;
        charts.main.data.datasets[0].data = selected.data;
        charts.main.data.datasets[0].label = selected.label;

        charts.main.update();

    }


    // QUALIDADE DA ÁGUA

    if (charts.water) {

        const selected = metrics[waterMetric] || metrics["pH"];

        charts.water.data.labels = history.labels;
        charts.water.data.datasets[0].data = selected.data;
        charts.water.data.datasets[0].label = selected.label;

        charts.water.update();

    }


    // RELATÓRIOS

    if (charts.report) {

        charts.report.data.labels = history.labels;
        charts.report.data.datasets[0].data = history.ph;

        charts.report.update();

    }

}


// ============================================================
// 16. SELETORES DOS GRÁFICOS
// ============================================================

document.getElementById("chartMetric")?.addEventListener(
    "change",
    atualizarGraficos
);

document.getElementById("waterMetric")?.addEventListener(
    "change",
    atualizarGraficos
);


// ============================================================
// 17. CONEXÃO COM O FIREBASE
// ============================================================

async function iniciarFirebase() {

    try {

        await signInAnonymously(auth);

        console.log("Site autenticado no Firebase.");

        // Estado da conexão do navegador com o Firebase.

        onValue(firebaseConnectionRef, snapshot => {

            setConnection(snapshot.val() === true);

        });


        // Dados atuais: atualizam os cards.
        // Não criam pontos no gráfico.

        onValue(
            sensoresRef,

            snapshot => {

                const sensores = snapshot.val();

                console.log("SENSORES RECEBIDOS DO FIREBASE:", sensores);

                if (sensores) {
                    updateTelemetry({
                        sensores: sensores
                    });
                }

            },

            error => {

                console.error("ERRO AO LER SENSORES:", error);

            }
        );


        // Histórico: carrega os registros persistentes do dia.

        iniciarHistoricoDiario();

    } catch (error) {

        console.error("Erro de autenticação:", error);

        setConnection(false);

    }

}


// ============================================================
// 18. CONTROLES DO ROBÔ
// ============================================================

function sendRobotCommand(command) {

    console.warn(
        "Canal de comandos do robô não configurado.",
        command
    );

    return false;

}


const controlButtons = document.querySelectorAll(".control button");

const commands = [
    "forward-left",
    "forward",
    "forward-right",
    "left",
    "stop",
    "right",
    "back-left",
    "backward",
    "back-right"
];


controlButtons.forEach((button, index) => {

    button.addEventListener("click", () => {

        sendRobotCommand(commands[index]);

    });

});


// ============================================================
// 19. PARADA DE EMERGÊNCIA
// ============================================================

document.querySelector(".emergency")?.addEventListener("click", () => {

    alert(
        "O canal de comandos do robô não está configurado. " +
        "Nenhum comando foi enviado."
    );

});


// ============================================================
// 20. FILTROS DOS RELATÓRIOS
// ============================================================

document.querySelectorAll(".reportfilters .btn").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".reportfilters .btn").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

    });

});


// ============================================================
// 21. INICIALIZAÇÃO
// ============================================================

document.addEventListener("DOMContentLoaded", () => {

    console.log("Interface ARCA carregada.");

    inicializarGraficos();

    iniciarFirebase();

    // Verifica se a ESP32 deixou de transmitir.

    setInterval(verificarStatusESP, 2000);

    // Detecta a virada do dia em Manaus.

    setInterval(iniciarHistoricoDiario, 10000);

});


// ============================================================
// FIM DO SCRIPT ARCA
// ============================================================
