import Repository from "./Repository";
import { getAppData } from "./DataRepository";
import { getUserBalance } from "./BalanceRepository";
import { getGameHistory } from "./HistoryRepository";

const EXTERNAL_GAME_NAMES = new Map([
	["aviator", "Aviator"],
	["fortuneWheels", "Fortune Wheels"],
]);
const AVIATOR_ORIGIN = process.env.REACT_APP_DESIAPI_GAME_ORIGIN || "https://aviator.desiapi.com";
const FORTUNE_WHEELS_ORIGIN = process.env.REACT_APP_DESIAPI_FORTUNE_WHEELS_ORIGIN || "https://fortune-game.desiapi.com";

const launchTasks = new Map();

function authHeaders(gameName) {
	const token = localStorage.getItem("authToken");
	if (!token) {
		const error = new Error(`Please sign in to play ${gameName}.`);
		error.code = "UNAUTHENTICATED";
		throw error;
	}
	return { Authorization: `Bearer ${token}` };
}

function launchExternalGame(gameType) {
	const gameName = EXTERNAL_GAME_NAMES.get(gameType);
	if (!gameName) {
		const error = new Error("This game is not available.");
		error.code = "UNAVAILABLE";
		return Promise.reject(error);
	}

	if (launchTasks.has(gameType)) {
		return launchTasks.get(gameType);
	}

	const request = Repository.post(`/external-games/${gameType}/launch`, undefined, {
		headers: authHeaders(gameName),
	}).finally(() => {
		launchTasks.delete(gameType);
		});
	launchTasks.set(gameType, request);
	return request;
}

function readPlayableUrl(redirectUrl, gameType) {
	if (typeof redirectUrl !== "string" || redirectUrl.trim() === "") {
		return "";
	}

	let parsed;
	try {
		parsed = new URL(redirectUrl);
	} catch (err) {
		return "";
	}

	const gameOrigin = gameType === "fortuneWheels" ? FORTUNE_WHEELS_ORIGIN : AVIATOR_ORIGIN;
	if (parsed.origin !== gameOrigin || parsed.protocol !== "https:" || parsed.username || parsed.password) {
		return "";
	}

	return redirectUrl;
}

function loadAccountAfterExternalGame() {
	return Promise.allSettled([
		getAppData(),
		getUserBalance(),
		getGameHistory({ page: 1, date: "", marketId: "" }),
	]).then(([appOutcome, balanceOutcome, historyOutcome]) => {
		const authFailed = [appOutcome, balanceOutcome, historyOutcome].some((outcome) => {
			const status = outcome.reason?.response?.status;
			return outcome.status === "rejected" && (status === 401 || status === 419);
		});

		return { appOutcome, balanceOutcome, historyOutcome, authFailed };
	});
}

export {
	EXTERNAL_GAME_NAMES,
	launchExternalGame,
	readPlayableUrl,
	loadAccountAfterExternalGame,
};
