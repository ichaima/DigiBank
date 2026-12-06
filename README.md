<div align="center">

<img src="src/assets/img/digibanklogo.png" alt="Logo DigiBank" width="110"/>

# DigiBank

**Plateforme bancaire 100 % digitale de demande de prêt en ligne**
*Simulation · Offre personnalisée · Dossier numérique avec OCR · Validation par un agent · Signature électronique du contrat*

![Angular](https://img.shields.io/badge/Angular-19-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Angular Material](https://img.shields.io/badge/Angular_Material-19-3F51B5?logo=angular&logoColor=white)
![Keycloak](https://img.shields.io/badge/Auth-Keycloak%20%2B%20JWT-4D4D4D)
![Status](https://img.shields.io/badge/Projet-PFE-gold)

</div>

---

## 📖 À propos

**DigiBank** est mon **Projet de Fin d'Études (PFE)**. L'objectif : digitaliser de bout en bout le parcours d'un crédit bancaire, de la simulation jusqu'à la signature du contrat, sans que le client n'ait à se déplacer en agence.

Le projet adresse trois profils d'utilisateurs, chacun avec son propre espace :

| Profil | Ce qu'il peut faire |
|---|---|
| 👤 **Client** | Simuler un prêt, choisir une offre, remplir son dossier en 5 étapes, suivre ses demandes, signer son contrat, consulter ses archives |
| 🏦 **Agent bancaire** (`bank_agent`) | Consulter les dossiers soumis, examiner les pièces justificatives, approuver ou rejeter (avec motif), demander des informations complémentaires, archiver |
| 🛡️ **Administrateur** | Suivre les statistiques globales (graphiques), traiter les signalements / retours utilisateurs |

---

## ✨ Fonctionnalités principales

### Côté client
- **Simulateur de prêt** interactif (montant, durée, revenu mensuel, assurance) avec calcul de la mensualité en temps réel
- **Offres personnalisées** générées par l'API en fonction de la simulation
- **Parcours de demande en 5 étapes** : informations personnelles → emploi → situation financière → récapitulatif → soumission
- **OCR intégré (Tesseract.js)** : pré-remplissage automatique des champs à partir de la pièce d'identité, du relevé bancaire et des justificatifs d'emploi
- **Brouillons** : sauvegarde et reprise d'une demande en cours à tout moment
- **Suivi en temps réel** du statut de chaque demande
- **Signature électronique du contrat** (canvas de signature + intégration dans le PDF via `pdf-lib`)
- **Archive client** des demandes terminées, **paramètres du compte** et **support / signalement**

### Côté agent bancaire
- Liste des demandes soumises avec **visualisation des documents** (aperçu PDF / image)
- Décisions : **approuver**, **rejeter avec motif**, **demander des informations complémentaires**
- **Archive agent** des dossiers traités

### Côté administrateur
- **Tableau de bord statistique** : graphiques en barres (demandes par statut) et en secteurs (statut des signalements) avec Chart.js
- **Gestion des signalements** utilisateurs (consultation et marquage « résolu »)

### Authentification et sécurité
- Inscription, connexion, **mot de passe oublié → code de vérification → réinitialisation**
- Authentification **JWT** adossée à **Keycloak**, avec **rafraîchissement automatique du token**
- **Intercepteur HTTP** qui injecte le token et rejoue la requête après un 401
- Accès conditionné par les **rôles** (client / `bank_agent` / admin)
- **Contexte invité** : un visiteur peut simuler un prêt avant de se connecter, sa simulation est ensuite rattachée à son compte

---

## 🔄 Cycle de vie d'une demande

```mermaid
stateDiagram-v2
    [*] --> Brouillon
    Brouillon --> SUBMITTED: Soumission
    SUBMITTED --> UNDER_REVIEW: Prise en charge par un agent
    UNDER_REVIEW --> ADDITIONAL_INFO_REQUIRED: Pièces manquantes
    ADDITIONAL_INFO_REQUIRED --> UNDER_REVIEW: Client complète le dossier
    UNDER_REVIEW --> APPROVED: Accord
    UNDER_REVIEW --> REJECTED: Refus (motif)
    APPROVED --> SIGNED: Signature du contrat
    SIGNED --> [*]
    REJECTED --> [*]
```

## 🧭 Parcours utilisateur

```mermaid
flowchart LR
    A[Accueil] --> B[Simulation du prêt]
    B --> C[Offre personnalisée]
    C --> D{Connecté ?}
    D -- Non --> E[Inscription / Connexion]
    D -- Oui --> F
    E --> F[Dossier en 5 étapes + OCR]
    F --> G[Soumission]
    G --> H[Étude par l'agent]
    H --> I[Accord]
    I --> J[Signature électronique]
    J --> K[Archive]
```

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Front["Frontend : Angular 19 (ce dépôt)"]
        UI[Composants standalone<br/>Tailwind + Material]
        SVC[Services · Guards · Interceptor]
        OCR[Tesseract.js · pdf-lib · Chart.js]
    end
    subgraph Back["Backend : Spring Boot 3 / Java 21"]
        API[API REST :9090<br/>Spring Security · OAuth2]
        PDF[iText 7<br/>génération de contrats PDF]
    end
    KC[(Keycloak :8180<br/>realm digibank-realm)]
    PG[(PostgreSQL<br/>demandes · offres · signalements)]
    MG[(MongoDB<br/>sessions · contexte temporaire)]
    UI --> SVC --> API
    UI --> OCR
    SVC -. JWT .-> KC
    API --> KC
    API --> PDF
    API --> PG
    API --> MG
```

> ℹ️ Ce dépôt contient le **frontend Angular**. Il communique avec une **API REST Spring Boot** (port `9090`) et un serveur **Keycloak** (port `8180`) configurés dans [`src/proxy.conf.json`](src/proxy.conf.json).
>
> 🔗 **Backend : [github.com/shayma-b/digibank (branche `digibank-backend`)](https://github.com/shayma-b/digibank/tree/digibank-backend)**

### Structure du projet

```
src/app/
├── auth/                     # login, signup, mot de passe oublié, code, reset, guard
├── home/                     # page d'accueil
├── loan-simulation/          # simulateur de prêt
├── offers/                   # offre personnalisée
├── loan-application/         # parcours en 5 étapes
│   ├── personal-info/        #   identité (OCR pièce d'identité)
│   ├── employment-info/      #   emploi (OCR justificatifs)
│   ├── financial-info/       #   finances (OCR relevé bancaire)
│   ├── summary/              #   récapitulatif
│   ├── submission/           #   soumission
│   └── document-preview/     #   aperçu des documents
├── user-dashboard/           # espace client (demandes, brouillons, archive, paramètres, support)
├── bankagent-dashboard/      # espace agent (demandes, archive)
├── admin-overview/           # espace admin
├── admin-stats/              # statistiques (Chart.js)
├── admin-reports/            # signalements
├── application-details-dialog/  reject-dialog/
├── services/                 # auth, loan-application, loan-simulation, stats, report
├── interceptors/             # injection du JWT + refresh sur 401
└── models/
```

---

## 🛠️ Stack technique

| Domaine | Technologies |
|---|---|
| Framework | Angular 19 (composants *standalone*), TypeScript 5.7, RxJS |
| UI / Design | Tailwind CSS 3, Angular Material / CDK, Font Awesome, animations GSAP |
| Backend | Spring Boot 3.4, Java 21, Maven, Spring Security (OAuth2 Resource Server) |
| Bases de données | PostgreSQL (Spring Data JPA / Hibernate), MongoDB (sessions et contexte temporaire) |
| Authentification | Keycloak (realm `digibank-realm`), JWT (`jwt-decode` côté Angular) |
| Documents | `tesseract.js` (OCR), `pdf-lib`, `ng2-pdf-viewer`, iText 7 (PDF côté serveur) |
| Visualisation | Chart.js, `ng2-charts`, `chartjs-plugin-datalabels` |
| Tests | Jasmine, Karma |

---

## 🚀 Installation et lancement

### Prérequis
- [Node.js](https://nodejs.org/) ≥ 18 et npm, puis Angular CLI : `npm install -g @angular/cli`
- [Java 21](https://adoptium.net/) (le backend embarque le wrapper Maven `mvnw`)
- [PostgreSQL](https://www.postgresql.org/) avec une base nommée `digibank`
- [MongoDB](https://www.mongodb.com/) sur le port `27017`
- [Keycloak](https://www.keycloak.org/) sur le port `8180`, avec un realm `digibank-realm`, un client `digibank-client` et un rôle `bank_agent`

### 1. Backend

```bash
git clone -b digibank-backend https://github.com/shayma-b/digibank.git digibank-backend
cd digibank-backend
```

Renseigner vos identifiants locaux (PostgreSQL, Keycloak) dans `src/main/resources/application.properties`, puis lancer :

```bash
./mvnw spring-boot:run
```

L'API démarre sur **http://localhost:9090**.

### 2. Frontend

```bash
git clone https://github.com/ichaima/DigiBank.git
cd DigiBank
npm install
npm start
```

Ouvrir ensuite **http://localhost:4200**.

### Autres commandes (frontend)

```bash
npm run build   # build de production -> dist/
npm test        # tests unitaires (Karma + Jasmine)
```

---

## 🗺️ Perspectives d'évolution

- [ ] Externaliser les URLs d'API dans `environment.ts` (au lieu de `localhost:9090` en dur)
- [ ] Externaliser les secrets du backend (variables d'environnement) et ne plus versionner `uploads/`
- [ ] Protéger toutes les routes sensibles avec `AuthGuard` + garde par rôle
- [ ] Notifications temps réel (WebSocket) à la place du *polling*
- [ ] Taux d'intérêt dynamique selon le profil du client
- [ ] Internationalisation (FR / EN / AR)
- [ ] Déploiement via Docker + CI/CD (GitHub Actions)

---

## 👩‍💻 Auteure

**Ichaima**  Projet de Fin d'Études
🔗 [GitHub : @ichaima](https://github.com/ichaima)

> *Ajoutez ici votre établissement, l'année universitaire, votre encadrant et vos liens (LinkedIn, e-mail).*

---

<div align="center">

⭐ Si ce projet vous plaît, n'hésitez pas à lui laisser une étoile !

</div>
