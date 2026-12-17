"""
Traduction des noeuds d'econometrie et series temporelles en blocs de code R.

Couvre la stationnarite (ADF/KPSS), cointegration (Johansen),
previsions ARIMA, VAR, analyse de survie (Kaplan-Meier),
difference des differences et tests d'hypotheses.
"""

from __future__ import annotations

from typing import Any

from app.core.code_generation.emitter import CodeBlock, r_cols, r_literal
from app.core.code_generation.r_nodes_base import TIDY, columns_helper, target_helper


AIDES_TEMPORELLES_R = r"""if (!exists("RESULTATS")) RESULTATS <- list()

lire_dates <- function(x) {
  # Une annee seule (1995) est lue comme une annee, comme dans l'application.
  n <- suppressWarnings(as.numeric(as.character(x)))
  ok <- n[!is.na(n)]
  if (mean(!is.na(n)) > 0.9 && all(ok %% 1 == 0 & ok >= 1000 & ok <= 3000)) {
    return(as.Date(ifelse(is.na(n), NA, paste0(n, "-01-01"))))
  }
  as.Date(x)
}

remplir <- function(v) {
  # Valeur manquante remplacee par la precedente (puis la suivante au debut).
  if (length(v) < 2) return(v)
  for (i in 2:length(v)) if (is.na(v[i])) v[i] <- v[i - 1]
  for (i in (length(v) - 1):1) if (is.na(v[i])) v[i] <- v[i + 1]
  v
}

series_temporelles <- function(df, date_col, colonnes) {
  # Meme preparation que l'application : tri par date, une ligne par date,
  # annees manquantes ajoutees, valeurs manquantes comblees.
  t <- as.data.frame(lapply(df[colonnes], function(v) as.numeric(v)))
  if (is.null(date_col)) return(t)
  d <- lire_dates(df[[date_col]])
  garde <- !is.na(d); t <- t[garde, , drop = FALSE]; d <- d[garde]
  o <- order(d); t <- t[o, , drop = FALSE]; d <- d[o]
  dern <- !duplicated(d, fromLast = TRUE); t <- t[dern, , drop = FALSE]; d <- d[dern]
  if (length(d) > 2 && all(format(d, "%m-%d") == "01-01")) {
    an <- as.integer(format(d, "%Y"))
    tous <- seq(min(an), max(an))
    t <- t[match(tous, an), , drop = FALSE]
  }
  t[] <- lapply(t, remplir)
  rownames(t) <- NULL
  t
}

adf_mackinnon <- function(stat, tendance) {
  # p-valeur de MacKinnon (1994), comme statsmodels.
  if (tendance) { mx <- 0.7; mn <- -16.18; et <- -2.89
    petit <- c(3.2512, 1.6047, 0.049588); grand <- c(2.5261, 0.61654, -0.37956, -0.060285)
  } else { mx <- 2.74; mn <- -18.83; et <- -1.61
    petit <- c(2.1659, 1.4412, 0.038269); grand <- c(1.7339, 0.93202, -0.12745, -0.010368) }
  if (stat > mx) return(1)
  if (stat < mn) return(0)
  coef <- if (stat <= et) petit else grand
  pnorm(sum(coef * stat^(seq_along(coef) - 1)))
}

adf_test <- function(s, tendance) {
  # ADF de statsmodels : retards choisis par AIC sur un echantillon commun,
  # puis regression refaite avec le retard retenu.
  n <- length(s); nt <- if (tendance) 2 else 1
  lmax <- min(ceiling(12 * (n / 100)^(1 / 4)), (n %/% 2) - nt - 1)
  ds <- diff(s)
  regresse <- function(k, debut) {
    idx <- debut:(n - 1)                      # indices dans ds
    y <- ds[idx]; niveau <- s[idx]
    X <- data.frame(niveau = niveau)
    if (k > 0) for (l in 1:k) X[[paste0("d", l)]] <- ds[idx - l]
    if (tendance) X$tendance <- seq_along(y) + debut - 1 + 1
    lm(y ~ ., data = cbind(y = y, X))
  }
  aics <- sapply(0:lmax, function(k) AIC(regresse(k, lmax + 1)))
  k <- (0:lmax)[which.min(aics)]
  fit <- regresse(k, k + 1)
  stat <- unname(coef(summary(fit))["niveau", "t value"])
  list(stat = stat, p = adf_mackinnon(stat, tendance), retards = k)
}

kpss_test <- function(s, tendance) {
  # KPSS de statsmodels, retards automatiques (Hobijn et al., 1998).
  n <- length(s)
  e <- if (tendance) residuals(lm(s ~ seq_len(n))) else s - mean(s)
  produit <- function(i) sum(e[(i + 1):n] * e[1:(n - i)])
  cl <- floor(n^(2 / 9)); s0 <- sum(e^2) / n; s1 <- 0
  if (cl >= 1) for (i in 1:cl) { r <- produit(i) / (n / 2); s0 <- s0 + r; s1 <- s1 + i * r }
  lags <- min(floor(1.1447 * ((s1 / s0)^2)^(1 / 3) * n^(1 / 3)), n - 1)
  s_hat <- sum(e^2)
  if (lags >= 1) for (i in 1:lags) s_hat <- s_hat + 2 * (1 - i / (lags + 1)) * produit(i)
  stat <- (sum(cumsum(e)^2) / n^2) / (s_hat / n)
  crit <- if (tendance) c(0.119, 0.146, 0.176, 0.216) else c(0.347, 0.463, 0.574, 0.739)
  list(stat = stat, p = approx(crit, c(0.10, 0.05, 0.025, 0.01), xout = stat, rule = 2)$y)
}

stationnarite <- function(s) {
  # ADF avec constante, ou constante + tendance si seule celle-ci rejette la
  # racine unitaire ; KPSS avec la meme specification (regle de l'application).
  s <- s[!is.na(s)]
  c_ <- adf_test(s, FALSE); ct <- adf_test(s, TRUE)
  tendance <- ct$p < 0.05 && c_$p >= 0.05
  u <- if (tendance) ct else c_
  k <- kpss_test(s, tendance)
  list(specification = if (tendance) "constante + tendance" else "constante",
       adf_stat = u$stat, adf_p = u$p, stationnaire = u$p < 0.05,
       kpss_stat = k$stat, kpss_p = k$p)
}"""

IMPORTS_TEMPORELS_R = [TIDY, AIDES_TEMPORELLES_R]


def _date_r(params: dict[str, Any]) -> str:
    d = params.get("date_col") or params.get("dateCol")
    return r_literal(str(d)) if d else "NULL"


def _sans_date(cols: list[str], params: dict[str, Any]) -> list[str]:
    d = params.get("date_col") or params.get("dateCol")
    return [c for c in cols if c != d]


def _colonnes_r(params: dict[str, Any], *cles: str, maximum: int = 10) -> str:
    cols = _sans_date(columns_helper(params, *cles), params)
    if cols:
        return r_cols(cols)
    return f"head(setdiff(names(df)[sapply(df, is.numeric)], {_date_r(params)}), {maximum})"


def emit_stationarity(params: dict[str, Any]) -> CodeBlock:
    """Tests de stationnarite ADF et KPSS (urca), regle de l'application."""
    return CodeBlock(imports=IMPORTS_TEMPORELS_R, body=[
        "# Tests de stationnarite (ADF et KPSS)",
        f"ts_df <- series_temporelles(df, {_date_r(params)}, {_colonnes_r(params, 'columns')})",
        "RESULTATS$stationnarite <- list()",
        "for (col in head(names(ts_df), 10)) {",
        "  r <- stationnarite(ts_df[[col]])",
        "  RESULTATS$stationnarite[[col]] <- r",
        '  cat(sprintf("%-20s ADF p=%.4f (%s)  KPSS p=%.4f\\n", col, r$adf_p, r$specification, r$kpss_p))',
        "}",
    ])


def emit_cointegration(params: dict[str, Any]) -> CodeBlock:
    """Test de cointegration de Johansen (urca::ca.jo), reglages de l'application."""
    return CodeBlock(imports=IMPORTS_TEMPORELS_R + ["library(urca)"], body=[
        "# Test de cointegration de Johansen (constante, 1 retard en differences)",
        f"coint_df <- na.omit(series_temporelles(df, {_date_r(params)}, {_colonnes_r(params, 'columns', maximum=5)}))",
        "jo <- urca::ca.jo(coint_df, type = 'trace', ecdet = 'none', K = 2)",
        "trace <- rev(unname(jo@teststat)); seuils <- rev(unname(jo@cval[, '5pct']))",
        "rang <- 0",
        "for (i in seq_along(trace)) {",
        '  cat(sprintf("r <= %d : trace=%.3f  seuil 5%%=%.3f\\n", i - 1, trace[i], seuils[i]))',
        "  if (trace[i] > seuils[i] && rang == i - 1) rang <- i",
        "}",
        'cat("Relations de cointegration retenues :", rang, "\\n")',
        "RESULTATS$johansen <- list(rang = rang, trace = trace)",
    ])


def emit_timeseries(params: dict[str, Any]) -> CodeBlock:
    """Prevision ARIMA avec l'ordre retenu par l'application."""
    value = target_helper(params) or params.get("value_col")
    steps = int(params.get("forecast_steps", 10) or 10)
    if not value:
        return CodeBlock(body=["# Prevision : aucune variable a prevoir configuree."],
                         note="serie manquante")
    body = [
        "# Prevision temporelle (ARIMA)",
        f"serie <- na.omit(series_temporelles(df, {_date_r(params)}, {r_cols([value])})[[1]])",
    ]
    ordre = params.get("_ordre_arima")
    if ordre:
        body.append(f"ordre <- c({', '.join(str(int(x)) for x in ordre)})  # ordre retenu par l'application")
    else:
        body += [
            "# d fixe par stationnarite, (p, q) par AIC, comme l'application",
            "d <- 0; test <- serie",
            "while (d < 2 && length(test) >= 10 && !stationnarite(test)$stationnaire) { test <- diff(test); d <- d + 1 }",
            "ordre <- c(1, d, 1); meilleur <- Inf",
            "for (p in 0:2) for (q in 0:2) {",
            "  if (p == 0 && q == 0) next",
            "  fit <- tryCatch(arima(serie, order = c(p, d, q), method = 'ML'), error = function(e) NULL)",
            "  if (!is.null(fit) && fit$aic < meilleur) { meilleur <- fit$aic; ordre <- c(p, d, q) }",
            "}",
        ]
    body += [
        "# L'AIC de R n'est pas calcule comme celui de statsmodels (Python) : il differe de",
        "# celui du rapport. L'ordre retenu et les previsions sont comparables.",
        "modele <- arima(serie, order = ordre, method = 'ML')",
        'cat("Ordre ARIMA :", ordre, " AIC :", round(modele$aic, 3), "\\n")',
        "RESULTATS$arima <- list(ordre = ordre, aic = modele$aic)",
        f"print(predict(modele, n.ahead = {steps}))",
    ]
    return CodeBlock(imports=IMPORTS_TEMPORELS_R, body=body)


def emit_multivariate_timeseries(params: dict[str, Any]) -> CodeBlock:
    """Causalite de Granger par paires, retard choisi par le BIC (comme l'application)."""
    regime = params.get("_regime_granger")
    body = [
        "# Causalite de Granger par paires (retard choisi par le BIC, 4 au plus)",
        f"mv_df <- series_temporelles(df, {_date_r(params)}, {_colonnes_r(params, 'value_cols', 'columns', maximum=5)})",
        "differencie <- function(s) { o <- 0; while (o < 2 && !stationnarite(s)$stationnaire) { s <- c(NA, diff(s)); s <- s[-1]; o <- o + 1 }; s }",
        "diff_df <- lapply(mv_df, differencie)",
        "longueur <- min(lengths(diff_df))",
        "diff_df <- as.data.frame(lapply(diff_df, function(s) tail(s, longueur)))",
    ]
    if regime:
        body.append(f"g_df <- if ({r_literal(regime)} == 'levels') mv_df else diff_df  # regime retenu par l'application")
    else:
        body.append("g_df <- if (all(sapply(mv_df, function(s) stationnarite(s)$stationnaire))) mv_df else diff_df")
    body += [
        "granger_f <- function(y, x, p) {",
        "  # Test F : les p valeurs passees de x ameliorent-elles la prevision de y ?",
        "  n <- length(y)",
        "  ret <- function(v, k) v[(p + 1 - k):(n - k)]",
        "  Y <- y[(p + 1):n]",
        "  Ly <- sapply(1:p, function(k) ret(y, k)); Lx <- sapply(1:p, function(k) ret(x, k))",
        "  r0 <- lm(Y ~ Ly); r1 <- lm(Y ~ Ly + Lx)",
        "  anova(r0, r1)$`Pr(>F)`[2]",
        "}",
        "retard_bic <- function(paire, pmax = 4) {",
        "  # BIC d'un VAR bivarie sur un echantillon commun, retard 0 compris (statsmodels).",
        "  M <- as.matrix(paire); n <- nrow(M); K <- ncol(M); Y <- M[(pmax + 1):n, , drop = FALSE]",
        "  bic <- sapply(0:pmax, function(p) {",
        "    X <- matrix(1, nrow(Y), 1)",
        "    if (p > 0) for (k in 1:p) X <- cbind(X, M[(pmax + 1 - k):(n - k), , drop = FALSE])",
        "    e <- Y - X %*% qr.solve(X, Y)",
        "    log(det(crossprod(e) / nrow(Y))) + log(nrow(Y)) / nrow(Y) * (p * K^2 + K)",
        "  })",
        "  max(1, (0:pmax)[which.min(bic)])",
        "}",
        "RESULTATS$granger <- list()",
        "for (cause in names(g_df)) for (effet in names(g_df)) {",
        "  if (cause == effet) next",
        "  paire <- na.omit(g_df[, c(effet, cause)])",
        "  if (nrow(paire) < 9) next",
        "  lag <- retard_bic(paire)",
        "  p <- granger_f(paire[[1]], paire[[2]], lag)",
        "  RESULTATS$granger[[paste0(cause, '->', effet)]] <- p",
        '  if (p < 0.05) cat(sprintf("%s precede %s (retard %d, p=%.4f)\\n", cause, effet, lag, p))',
        "}",
    ]
    return CodeBlock(imports=IMPORTS_TEMPORELS_R, body=body)


def emit_survival(params: dict[str, Any]) -> CodeBlock:
    """Courbe de survie de Kaplan-Meier (survival)."""
    duration = params.get("durationCol") or params.get("duration_col")
    event = params.get("eventCol") or params.get("event_col")
    if not duration or not event:
        return CodeBlock(body=["# Analyse de survie : colonnes duree/evenement non configurees."],
                         note="colonnes duree/evenement manquantes")
    return CodeBlock(imports=[TIDY, "library(survival)"], body=[
        "# Analyse de survie (Kaplan-Meier)",
        f"surv_df <- df[, {r_cols([str(duration), str(event)])}, drop = FALSE] %>% tidyr::drop_na()",
        f"objet <- survival::Surv(surv_df[[{r_literal(str(duration))}]], "
        f"surv_df[[{r_literal(str(event))}]])",
        "ajuste <- survival::survfit(objet ~ 1)",
        "print(ajuste)",
        "plot(ajuste, xlab = 'Duree', ylab = 'Survie', main = 'Courbe de Kaplan-Meier')",
    ])


def emit_causal(params: dict[str, Any]) -> CodeBlock:
    """Inference causale : difference des differences (DiD)."""
    treat = params.get("treatmentCol") or params.get("treatment_col")
    outcome = params.get("outcomeCol") or params.get("outcome_col")
    period = params.get("timeCol") or params.get("time_col")
    if not (treat and outcome and period):
        return CodeBlock(body=["# Inference causale : colonnes non configurees."],
                         note="colonnes DiD manquantes")
    return CodeBlock(imports=[TIDY], body=[
        "# Inference causale : difference des differences",
        f"did_df <- df[, {r_cols([str(outcome), str(treat), str(period)])}, drop = FALSE] "
        "%>% tidyr::drop_na()",
        "names(did_df) <- c('resultat', 'traitement', 'periode')",
        "modele <- lm(resultat ~ traitement * periode, data = did_df)",
        "print(summary(modele))",
        'cat(sprintf("Effet causal (ATT) : %.6f\\n", coef(modele)[["traitement:periode"]]))',
    ])


def emit_hypothesis(params: dict[str, Any]) -> CodeBlock:
    """Comparaison de groupes (test t ou ANOVA)."""
    group = params.get("groupCol") or params.get("group_col")
    value = target_helper(params) or params.get("valueCol")
    if not (group and value):
        return CodeBlock(body=["# Test d'hypothese : colonnes non configurees."],
                         note="colonnes de test manquantes")
    return CodeBlock(imports=[TIDY], body=[
        "# Comparaison de groupes",
        f"test_df <- df[, {r_cols([str(group), str(value)])}, drop = FALSE] %>% tidyr::drop_na()",
        "test_df$groupe <- as.factor(test_df$groupe)",
        "n_groupes <- nlevels(droplevels(test_df$groupe))",
        "if (n_groupes == 2) {",
        "  print(t.test(valeur ~ groupe, data = test_df))",
        "} else if (n_groupes > 2) {",
        "  print(summary(aov(valeur ~ groupe, data = test_df)))",
        "} else {",
        '  cat("Pas assez de groupes exploitables.\\n")',
        "}",
    ])
