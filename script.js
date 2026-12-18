// ============================================================
// ARCA - SCRIPT PRINCIPAL
// Firebase + Navegação + Sensores + Gráficos em tempo real
// Sem modo demonstração e sem leituras simuladas
// ============================================================


// ============================================================
// 1. FIREBASE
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


const firebaseConfig = {
    apiKey: "AIzaSyC1lmcq28WPLftAEyXlXqx77kchGn_kuT0",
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

console.log("Firebase ARCA inicializado.");


// ============================================================
// 2. VARIÁVEIS GERAIS
// ============================================================

let lastTelemetry = null;
let firebaseConectado = false;

const MAX_HISTORY = 1000;


// ============================================================
// 3. HISTÓRICO DOS SENSORES
// ============================================================

const history = {
    labels: [],
    temperature: [],
    ph: [],
    tds: [],
    turbidity: [],
    oxygen: [],
    conductivity: [],
    orp: []
};


// ============================================================
// 4. FUNÇÕES AUXILIARES
// ============================================================

function fmt(value, decimals = 1) {

    if (
        value === null ||
        value === undefined ||
        Number.isNaN(Number(value))
    ) {
        return "--";
    }

    return Number(value).toLocaleString("pt-BR", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
    });
}


function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }

}


function getLocalTime() {

    return new Date().toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

}


// ============================================================
// 5. STATUS DA CONEXÃO
// ============================================================

function setConnection(status, detail, online = false) {

    setText("connectionStatus", status);
    setText("connectionDetail", detail);

    const pill = document.querySelector(".topright .online");

    if (pill) {

        pill.textContent = online
            ? "● SISTEMA ONLINE"
            : "● SEM CONEXÃO";

        pill.classList.toggle("online", online);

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

    const crumb = document.getElementById("crumb");

    if (crumb) {
        crumb.textContent = page.toUpperCase();
    }

    const side = document.getElementById("side");

    if (side) {
        side.classList.remove("open");
    }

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

const hamburger = document.getElementById("hamb");

if (hamburger) {

    hamburger.addEventListener("click", () => {

        const side = document.getElementById("side");

        if (side) {
            side.classList.toggle("open");
        }

    });

}


// ============================================================
// 8. RELÓGIO LOCAL
// ============================================================

function atualizarRelogio() {

    const clock = document.getElementById("clock");

    if (!clock) {
        return;
    }

    clock.textContent = new Date().toLocaleTimeString("pt-BR");

}

atualizarRelogio();

setInterval(atualizarRelogio, 1000);


// ============================================================
// 9. NORMALIZAÇÃO DOS DADOS DO FIREBASE
// ============================================================

function normalizeTelemetry(data) {

    if (!data) {
        return null;
    }

    const sensores = data.sensores || data.water || {};
    const robo = data.robo || data.robot || {};
    const gps = data.gps || {};

    return {

        robot: {

            battery:
                robo.bateria ??
                robo.battery,

            speed:
                robo.velocidade ??
                robo.speed,

            internalTemp:
                robo.temperaturaInterna ??
                robo.internalTemp,

            compartment:
                robo.compartimento ??
                robo.compartment,

            mode:
                robo.modo ??
                robo.mode

        },

        water: {

            temperature:
                sensores.temperatura ??
                sensores.temperature,

            ph:
                sensores.ph,

            tds:
                sensores.tds,

            turbidityADC:
                sensores.turbidez_adc,

            turbidityVoltage:
                sensores.turbidez_tensao,

            turbidity:
                sensores.turbidez_ntu ??
                sensores.turbidez ??
                sensores.turbidity,

            oxygen:
                sensores.oxigenio ??
                sensores.oxygen,

            conductivity:
                sensores.condutividade ??
                sensores.conductivity,

            orp:
                sensores.orp,

            chlorine:
                sensores.cloro ??
                sensores.chlorine,

            fluoride:
                sensores.fluoreto ??
                sensores.fluoride

        },

        gps: {

            lat:
                gps.latitude ??
                gps.lat,

            lon:
                gps.longitude ??
                gps.lon,

            speed:
                gps.velocidade ??
                gps.speed,

            distance:
                gps.distancia ??
                gps.distance,

            satellites:
                gps.satelites ??
                gps.satellites

        }

    };

}


// ============================================================
// 10. ATUALIZAÇÃO DOS CARDS
// ============================================================

function atualizarSensorAgua(index, value) {

    const cards = document.querySelectorAll(".sensor-grid .sensor");

    if (!cards[index]) {
        return;
    }

    const valueElement = cards[index].querySelector(".value");

    if (valueElement) {
        valueElement.textContent = value;
    }

}


function updateTelemetry(data) {

    const telemetry = normalizeTelemetry(data);

    if (!telemetry) {
        return;
    }

    lastTelemetry = telemetry;

    const robot = telemetry.robot || {};
    const water = telemetry.water || {};
    const gps = telemetry.gps || {};


    // --------------------------------------------------------
    // BATERIA
    // --------------------------------------------------------

    if (robot.battery !== undefined) {

        const value = fmt(robot.battery, 0) + "%";

        setText("batteryValue", value);
        setText("robotBattery", value);
        setText("topBattery", value);

    }


    // --------------------------------------------------------
    // VELOCIDADE
    // --------------------------------------------------------

    const speed = robot.speed ?? gps.speed;

    if (speed !== undefined) {

        const value = fmt(speed, 1) + " m/s";

        setText("gpsSpeedValue", value);
        setText("mapSpeed", value);

    }


    // --------------------------------------------------------
    // TEMPERATURA INTERNA
    // --------------------------------------------------------

    if (robot.internalTemp !== undefined) {

        setText(
            "internalTemp",
            fmt(robot.internalTemp, 1) + " °C"
        );

    }


    // --------------------------------------------------------
    // COMPARTIMENTO
    // --------------------------------------------------------

    if (robot.compartment !== undefined) {

        setText(
            "compartmentValue",
            fmt(robot.compartment, 0) + "%"
        );

    }


    // --------------------------------------------------------
    // TEMPERATURA DA ÁGUA
    // --------------------------------------------------------

    if (water.temperature !== undefined) {

        const value = fmt(water.temperature, 1) + " °C";

        setText("temperatureValue", value);
        setText("temperatureTableValue", value);
        setText("temperatureWaterDuplicate", value);

        atualizarSensorAgua(0, value);

    }


    // --------------------------------------------------------
    // pH
    // --------------------------------------------------------

    if (water.ph !== undefined) {

        const value = fmt(water.ph, 2);

        setText("phValue", value);
        setText("phTableValue", value);

        atualizarSensorAgua(1, value);

    }


    // --------------------------------------------------------
    // TDS
    // --------------------------------------------------------

    if (water.tds !== undefined) {

        const value = fmt(water.tds, 0) + " ppm";

        setText("tdsValue", value);
        setText("tdsTableValue", value);

        atualizarSensorAgua(3, value);

    }


    // --------------------------------------------------------
    // TURBIDEZ ADC
    // --------------------------------------------------------

    if (water.turbidityADC !== undefined) {

        setText(
            "turbidityAdcValue",
            fmt(water.turbidityADC, 0)
        );

    }


    // --------------------------------------------------------
    // TURBIDEZ TENSÃO
    // --------------------------------------------------------

    if (water.turbidityVoltage !== undefined) {

        const value = fmt(water.turbidityVoltage, 3) + " V";

        setText("turbidityVoltageValue", value);
        setText("turbidityVoltageTableValue", value);

    }


    // --------------------------------------------------------
    // TURBIDEZ
    // --------------------------------------------------------

    if (water.turbidity !== undefined) {

        const value = fmt(water.turbidity, 1) + " NTU";

        setText("turbidityValue", value);
        setText("turbidityTableValue", value);

        atualizarSensorAgua(2, value);

    }


    // --------------------------------------------------------
    // OXIGÊNIO
    // --------------------------------------------------------

    if (water.oxygen !== undefined) {

        const value = fmt(water.oxygen, 1) + " mg/L";

        setText("oxygenValue", value);

    }


    // --------------------------------------------------------
    // CONDUTIVIDADE
    // --------------------------------------------------------

    if (water.conductivity !== undefined) {

        const value = fmt(water.conductivity, 0) + " µS/cm";

        setText("conductivityValue", value);

        atualizarSensorAgua(4, value);

    }


    // --------------------------------------------------------
    // ORP
    // --------------------------------------------------------

    if (water.orp !== undefined) {

        const value = fmt(water.orp, 0) + " mV";

        setText("orpValue", value);

        atualizarSensorAgua(5, value);

    }


    // --------------------------------------------------------
    // CLORO
    // --------------------------------------------------------

    if (water.chlorine !== undefined) {

        const value = fmt(water.chlorine, 2) + " mg/L";

        setText("chlorineValue", value);

        atualizarSensorAgua(6, value);

    }


    // --------------------------------------------------------
    // FLUORETO
    // --------------------------------------------------------

    if (water.fluoride !== undefined) {

        const value = fmt(water.fluoride, 2) + " mg/L";

        setText("fluorideValue", value);

        atualizarSensorAgua(7, value);

    }


    // --------------------------------------------------------
    // GPS
    // --------------------------------------------------------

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


    // --------------------------------------------------------
    // HISTÓRICO E GRÁFICOS
    // --------------------------------------------------------

    adicionarHistorico(water);

    atualizarGraficos();

}


// ============================================================
// 11. HISTÓRICO DAS LEITURAS
// ============================================================

function adicionarHistorico(water) {

    // Cada atualização recebida do Firebase gera um ponto.
    // Não descarta valores repetidos.
    // O horário é o momento local da recepção.

    history.labels.push(getLocalTime());

    const sensores = [
        "temperature",
        "ph",
        "tds",
        "turbidity",
        "oxygen",
        "conductivity",
        "orp"
    ];

    sensores.forEach(sensor => {

        const value = water[sensor];

        if (
            value !== undefined &&
            value !== null &&
            !Number.isNaN(Number(value))
        ) {

            history[sensor].push(Number(value));

        } else {

            history[sensor].push(null);

        }

    });


    // Mantém os arrays com o mesmo tamanho
    history.labels = history.labels.slice(-MAX_HISTORY);

    sensores.forEach(sensor => {
        history[sensor] = history[sensor].slice(-MAX_HISTORY);
    });

}


// ============================================================
// 12. GRÁFICOS
// ============================================================

const charts = {};


function createChart(id, type, labels, data, label) {

    const canvas = document.getElementById(id);

    if (!canvas) {
        return null;
    }

    if (typeof Chart === "undefined") {

        console.error("Chart.js não foi carregado.");

        return null;

    }

    return new Chart(canvas, {

        type: type,

        data: {

            labels: labels,

            datasets: [{

                label: label,
                data: data,

                tension: 0.25,
                borderWidth: 2,

                pointRadius: 3,
                pointHoverRadius: 6,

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
                        text: "Horário local da recepção"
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

                        title: function(context) {

                            return "Recebido às " + context[0].label;

                        }

                    }

                }

            }

        }

    });

}


// ============================================================
// 13. INICIALIZAÇÃO DOS GRÁFICOS
// ============================================================

function inicializarGraficos() {

    charts.main = createChart(
        "mainChart",
        "line",
        history.labels,
        history.temperature,
        "Temperatura"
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

}


// ============================================================
// 14. ATUALIZAÇÃO DOS GRÁFICOS
// ============================================================

function atualizarGraficos() {

    // --------------------------------------------------------
    // DASHBOARD
    // --------------------------------------------------------

    if (charts.main) {

        const metric = document.getElementById("chartMetric")?.value;

        let data = history.temperature;
        let label = "Temperatura (°C)";

        if (metric === "pH") {

            data = history.ph;
            label = "pH";

        } else if (metric === "Turbidez") {

            data = history.turbidity;
            label = "Turbidez (NTU)";

        } else if (metric === "TDS") {

            data = history.tds;
            label = "TDS (ppm)";

        } else if (metric === "Oxigênio dissolvido") {

            data = history.oxygen;
            label = "Oxigênio dissolvido";

        } else if (metric === "Condutividade") {

            data = history.conductivity;
            label = "Condutividade";

        } else if (metric === "ORP") {

            data = history.orp;
            label = "ORP (mV)";

        }

        charts.main.data.labels = history.labels;
        charts.main.data.datasets[0].data = data;
        charts.main.data.datasets[0].label = label;

        charts.main.update();

    }


    // --------------------------------------------------------
    // QUALIDADE DA ÁGUA
    // --------------------------------------------------------

    if (charts.water) {

        const metric = document.getElementById("waterMetric")?.value;

        let data = history.ph;
        let label = "pH";

        if (metric === "Temperatura") {

            data = history.temperature;
            label = "Temperatura (°C)";

        } else if (metric === "Turbidez") {

            data = history.turbidity;
            label = "Turbidez (NTU)";

        } else if (metric === "TDS") {

            data = history.tds;
            label = "TDS (ppm)";

        } else if (
            metric === "O₂ dissolvido" ||
            metric === "Oxigênio dissolvido"
        ) {

            data = history.oxygen;
            label = "Oxigênio dissolvido";

        } else if (metric === "Condutividade") {

            data = history.conductivity;
            label = "Condutividade";

        } else if (metric === "ORP") {

            data = history.orp;
            label = "ORP (mV)";

        }

        charts.water.data.labels = history.labels;
        charts.water.data.datasets[0].data = data;
        charts.water.data.datasets[0].label = label;

        charts.water.update();

    }


    // --------------------------------------------------------
    // RELATÓRIOS
    // --------------------------------------------------------

    if (charts.report) {

        charts.report.data.labels = history.labels;
        charts.report.data.datasets[0].data = history.ph;

        charts.report.update();

    }

}


// ============================================================
// 15. SELETORES DOS GRÁFICOS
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
// 16. FIREBASE - RECEBER DADOS REAIS
// ============================================================

const arcaRef = ref(database, "ARCA");


async function iniciarFirebase() {

    try {

        await signInAnonymously(auth);

        console.log("Site autenticado no Firebase.");

        onValue(

            arcaRef,

            snapshot => {

                const data = snapshot.val();

                console.log("Atualização recebida do Firebase:", data);

                if (!data) {

                    setConnection(
                        "FIREBASE CONECTADO",
                        "Conectado, mas ainda não existem dados em /ARCA.",
                        true
                    );

                    return;

                }

                firebaseConectado = true;

                updateTelemetry(data);

                setConnection(
                    "FIREBASE CONECTADO",
                    "Recebendo dados reais dos sensores pelo Firebase.",
                    true
                );

            },

            error => {

                console.error("Erro no Firebase:", error);

                setConnection(
                    "ERRO NO FIREBASE",
                    "Não foi possível ler o Realtime Database.",
                    false
                );

            }

        );

    } catch (error) {

        console.error("Erro de autenticação:", error);

        setConnection(
            "ERRO DE AUTENTICAÇÃO",
            "Verifique se o login anônimo está habilitado no Firebase.",
            false
        );

    }

}


// ============================================================
// 17. CONTROLES DO ROBÔ
// ============================================================

// O site não envia comandos diretamente ao Firebase.
// Para isso é necessário implementar um canal de comando
// específico entre o painel e a ESP32.

function sendRobotCommand(command) {

    console.warn(
        "Canal de comandos do robô não configurado.",
        command
    );

    setConnection(
        "SENSORES ONLINE",
        "Leituras disponíveis. Canal de comandos do robô não configurado.",
        true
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

        const command = commands[index];

        sendRobotCommand(command);

    });

});


// ============================================================
// 18. PARADA DE EMERGÊNCIA
// ============================================================

const emergency = document.querySelector(".emergency");

if (emergency) {

    emergency.onclick = () => {

        alert(
            "O canal de comandos do robô não está configurado. " +
            "Nenhum comando foi enviado."
        );

    };

}


// ============================================================
// 19. FILTROS DOS RELATÓRIOS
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
// 20. INICIALIZAÇÃO
// ============================================================

document.addEventListener("DOMContentLoaded", () => {

    console.log("Interface ARCA carregada.");

    inicializarGraficos();

    iniciarFirebase();

});


// ============================================================
// FIM DO SCRIPT ARCA
// ============================================================
