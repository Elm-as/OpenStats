"""
Traduction des noeuds d'analyse et de modelisation en blocs de code R.

Couvre les statistiques descriptives, correlations, VIF, PCA, t-SNE,
K-Means, regression, classification et explicabilite.
"""

from __future__ import annotations

from typing import Any

from app.core.code_generation.emitter import CodeBlock, r_cols, r_literal
from app.core.code_generation.r_nodes_base import (
    TIDY,
    columns_helper,
    numeric_subset_helper,
    target_helper,
)


def emit_descriptive_numeric(params: dict[str, Any]) -> CodeBlock:
    """Statistiques descriptives pour les variables numeriques."""
    return CodeBlock(imports=[TIDY, "library(psych)"], body=[
        "# Statistiques descriptives (variables numeriques)",
        f"num <- {numeric_subset_helper(params)}",
        "print(psych::describe(num))",
    ])


def emit_descriptive_categorical(params: dict[str, Any]) -> CodeBlock:
    """Statistiques descriptives pour les variables qualitatives."""
    cols = columns_helper(params, "columns")
    subset = (f"df[, {r_cols(cols)}, drop = FALSE]" if cols
              else "df %>% select(where(~ !is.numeric(.)))")
    return CodeBlock(imports=[TIDY], body=[
        "# Statistiques descriptives (variables qualitatives)",
        f"cat_df <- {subset}",
        "for (col in names(cat_df)) {",
        '  cat(sprintf("--- %s ---\\n", col))',
        "  print(head(sort(table(cat_df[[col]], useNA = 'ifany'), decreasing = TRUE), 20))",
        "}",
    ])


def emit_correlation(params: dict[str, Any]) -> CodeBlock:
    """Matrice de correlation avec corrplot."""
    method = str(params.get("method", "pearson"))
    return CodeBlock(imports=[TIDY, "library(corrplot)"], body=[
        f"# Matrice de correlation ({method})",
        f"num <- {numeric_subset_helper(params)}",
        f"mat <- cor(num, use = 'pairwise.complete.obs', method = {r_literal(method)})",
        "print(round(mat, 3))",
        "corrplot::corrplot(mat, method = 'color', addCoef.col = 'black', "
        "tl.col = 'black', number.cex = 0.7)",
    ])


def emit_vif(params: dict[str, Any]) -> CodeBlock:
    """Facteurs d'inflation de la variance (car::vif)."""
    return CodeBlock(imports=[TIDY, "library(car)"], body=[
        "# Facteurs d'inflation de la variance",
        "num <- df %>% select(where(is.numeric)) %>% tidyr::drop_na()",
        "if (ncol(num) >= 3) {",
        "  cible <- names(num)[1]",
        "  formule <- as.formula(paste0('`', cible, '` ~ .'))",
        "  print(car::vif(lm(formule, data = num)))",
        "} else {",
        '  cat("VIF : au moins 3 variables numeriques requises.\\n")',
        "}",
    ])


def emit_pca(params: dict[str, Any]) -> CodeBlock:
    """Analyse en composantes principales via FactoMineR."""
    n_components = int(params.get("n_components", 2) or 2)
    return CodeBlock(imports=[TIDY, "library(FactoMineR)", "library(factoextra)"], body=[
        "# Analyse en composantes principales",
        f"num <- {numeric_subset_helper(params)} %>% tidyr::drop_na()",
        f"acp <- FactoMineR::PCA(num, ncp = {n_components}, graph = FALSE)",
        "print(acp$eig)",
        "print(factoextra::fviz_pca_biplot(acp, repel = TRUE))",
    ])


def emit_manifold(params: dict[str, Any]) -> CodeBlock:
    """Projection non-lineaire (t-SNE via Rtsne)."""
    return CodeBlock(imports=[TIDY, "library(Rtsne)"], body=[
        "# Projection non lineaire (t-SNE)",
        "num <- df %>% select(where(is.numeric)) %>% tidyr::drop_na() %>% distinct()",
        "perplexite <- max(5, min(30, floor((nrow(num) - 1) / 3)))",
        "emb <- Rtsne::Rtsne(as.matrix(scale(num)), dims = 2, perplexity = perplexite)",
        "plot(emb$Y, xlab = 'Dim 1', ylab = 'Dim 2', main = 'Projection t-SNE')",
    ])


def emit_cluster(params: dict[str, Any]) -> CodeBlock:
    """Clustering K-Means avec silhouette moyenne."""
    k = int(params.get("n_clusters", params.get("k", 3)) or 3)
    return CodeBlock(imports=[TIDY, "library(cluster)"], body=[
        f"# Classification non supervisee (K-Means, k={k})",
        "num <- df %>% select(where(is.numeric)) %>% tidyr::drop_na()",
        "mat <- scale(num)",
        "set.seed(0)",
        f"km <- kmeans(mat, centers = {k}, nstart = 10)",
        "print(table(km$cluster))",
        "sil <- cluster::silhouette(km$cluster, dist(mat))",
        'cat(sprintf("Silhouette moyenne : %.4f\\n", mean(sil[, 3])))',
    ])


def _regression_application_r(app: dict[str, Any]) -> CodeBlock:
    """Rejoue en R le modele retenu par l'application : memes variables, meme decoupage.

    Les forets et le boosting de R (ranger, gbm) ne tirent pas le hasard comme
    scikit-learn : les chiffres sont proches, pas identiques. La regression
    lineaire, elle, donne les memes chiffres.
    """
    from app.core.code_generation.r_nodes_econometrics import IMPORTS_TEMPORELS_R

    p = app.get("params") or {}
    n = int(app["train_size"])
    classe = app["classe"]
    imports = list(IMPORTS_TEMPORELS_R)
    if classe == "RandomForestRegressor":
        imports.append("library(ranger)")
        profondeur = p.get("max_depth")
        ajuste = (
            f"ranger::ranger(formule, data = train, num.trees = {int(p.get('n_estimators', 100))}, "
            f"max.depth = {int(profondeur) if profondeur else 0}, min.node.size = {int(p.get('min_samples_split', 2))}, "
            "mtry = ncol(train) - 1, seed = 42)"
        )
        predit = "predict(modele, data = test)$predictions"
        note = "Foret aleatoire (ranger) : chiffres proches de l'application, pas identiques."
    elif classe == "GradientBoostingRegressor":
        imports.append("library(gbm)")
        ajuste = (
            f"gbm::gbm(formule, data = train, distribution = 'gaussian', n.trees = {int(p.get('n_estimators', 100))}, "
            f"interaction.depth = {int(p.get('max_depth', 3))}, shrinkage = {float(p.get('learning_rate', 0.1))}, "
            "bag.fraction = 1, n.minobsinnode = 1)"
        )
        predit = f"predict(modele, newdata = test, n.trees = {int(p.get('n_estimators', 100))})"
        note = "Gradient boosting (gbm) : chiffres proches de l'application, pas identiques."
    else:
        ajuste = "lm(formule, data = train)"
        predit = "predict(modele, newdata = test)"
        note = ("" if classe == "LinearRegression"
                else f"{app.get('model_name') or classe} n'existe pas tel quel en R : regression lineaire a la place.")
    body = [
        f"# Modele retenu par l'application : {app.get('model_name') or classe}",
    ]
    if note:
        body.append(f"# {note}")
    body += [
        "set.seed(42)",
        f"variables <- {r_cols(app['features'])}",
        f"cible <- {r_literal(app['target'])}",
        "mod_df <- as.data.frame(df)[!is.na(df[[cible]]), , drop = FALSE]",
    ]
    if app.get("temporal_column"):
        body += [
            f"# Decoupage temporel : les {n} premieres dates pour l'entrainement, la suite pour le test",
            f"mod_df <- mod_df[order(lire_dates(mod_df[[{r_literal(app['temporal_column'])}]])), , drop = FALSE]",
        ]
    body += [
        "mod_df <- mod_df[, c(variables, cible), drop = FALSE]",
        f"train <- mod_df[1:{n}, , drop = FALSE]; test <- mod_df[-(1:{n}), , drop = FALSE]",
        "# Valeurs manquantes : mediane (nombres) ou modalite la plus frequente, calculees sur l'entrainement",
        "for (v in variables) {",
        "  if (is.numeric(train[[v]])) {",
        "    m <- median(train[[v]], na.rm = TRUE); train[[v]][is.na(train[[v]])] <- m; test[[v]][is.na(test[[v]])] <- m",
        "  } else {",
        "    m <- names(which.max(table(train[[v]]))); train[[v]][is.na(train[[v]])] <- m; test[[v]][is.na(test[[v]])] <- m",
        "    train[[v]] <- factor(train[[v]]); test[[v]] <- factor(test[[v]], levels = levels(train[[v]]))",
        "  }",
        "}",
        "formule <- as.formula(paste0('`', cible, '` ~ ', paste0('`', variables, '`', collapse = ' + ')))",
        f"modele <- {ajuste}",
        f"prev <- {predit}",
        "r2 <- 1 - sum((test[[cible]] - prev)^2) / sum((test[[cible]] - mean(test[[cible]]))^2)",
        "rmse <- sqrt(mean((test[[cible]] - prev)^2))",
        'cat(sprintf("Test : R2 = %.4f  RMSE = %.4f  (%d observations)\\n", r2, rmse, nrow(test)))',
        "RESULTATS$modele <- list(r2 = r2, rmse = rmse)",
    ]
    return CodeBlock(imports=imports, body=body)


def emit_regression(params: dict[str, Any]) -> CodeBlock:
    """Regression lineaire ordinaire ou avec erreurs robustes."""
    if isinstance(params.get("_app"), dict):
        return _regression_application_r(params["_app"])
    target = target_helper(params)
    if not target:
        return CodeBlock(body=["# Regression : aucune variable cible configuree."],
                         note="cible manquante")
    features = columns_helper(params, "features", "columns")
    robust = bool(params.get("robust_se"))
    imports = [TIDY]
    body = [
        f"# Regression sur {target}",
        (f"variables <- {r_cols(features + [target])}" if features
         else f"variables <- union(names(df %>% select(where(is.numeric))), {r_cols([target])})"),
        "reg_df <- df[, intersect(variables, names(df)), drop = FALSE] %>% tidyr::drop_na()",
        f"formule <- as.formula(paste0('`', {r_literal(target)}, '` ~ .'))",
        "modele <- lm(formule, data = reg_df)",
        "print(summary(modele))",
    ]
    if robust:
        imports += ["library(sandwich)", "library(lmtest)"]
        body += [
            "# Erreurs standard robustes (heteroscedasticite detectee par le diagnostic)",
            "print(lmtest::coeftest(modele, vcov. = sandwich::vcovHC(modele, type = 'HC1')))",
        ]
    return CodeBlock(imports=imports, body=body)


def emit_classification(params: dict[str, Any]) -> CodeBlock:
    """Classification par foret aleatoire (randomForest)."""
    target = target_helper(params)
    if not target:
        return CodeBlock(body=["# Classification : aucune variable cible configuree."],
                         note="cible manquante")
    features = columns_helper(params, "features", "columns")
    return CodeBlock(imports=[TIDY, "library(randomForest)"], body=[
        f"# Classification de {target}",
        (f"variables <- {r_cols(features + [target])}" if features
         else f"variables <- names(df)"),
        "cls_df <- df[, intersect(variables, names(df)), drop = FALSE] %>% tidyr::drop_na()",
        f"cls_df[[{r_literal(target)}]] <- as.factor(cls_df[[{r_literal(target)}]])",
        f"formule <- as.formula(paste0('`', {r_literal(target)}, '` ~ .'))",
        "set.seed(0)",
        "modele <- randomForest::randomForest(formule, data = cls_df, ntree = 200)",
        "print(modele)",
        "print(randomForest::importance(modele))",
    ])


def emit_explainability(params: dict[str, Any]) -> CodeBlock:
    """Importance des variables par foret aleatoire."""
    target = target_helper(params)
    if not target:
        return CodeBlock(body=["# Explicabilite : aucune variable cible configuree."],
                         note="cible manquante")
    return CodeBlock(imports=[TIDY, "library(randomForest)"], body=[
        f"# Importance des variables pour {target}",
        "num <- df %>% select(where(is.numeric)) %>% tidyr::drop_na()",
        f"formule <- as.formula(paste0('`', {r_literal(target)}, '` ~ .'))",
        "set.seed(0)",
        "modele <- randomForest::randomForest(formule, data = num, ntree = 200, importance = TRUE)",
        "print(randomForest::importance(modele))",
        "randomForest::varImpPlot(modele)",
    ], note="SHAP n'a pas d'equivalent direct : importance par permutation utilisee")
