export type Locale = "en" | "fr" | "ar";

export const LOCALE_STORAGE_KEY = "kinatlas_locale_v1";

export const SUPPORTED_LOCALES: Array<{
  code: Locale;
  short: string;
  nativeName: string;
  dir: "ltr" | "rtl";
}> = [
  { code: "en", short: "EN", nativeName: "English", dir: "ltr" },
  { code: "fr", short: "FR", nativeName: "Français", dir: "ltr" },
  { code: "ar", short: "ع", nativeName: "العربية", dir: "rtl" },
];

export function isRtlLocale(locale: Locale): boolean {
  return locale === "ar";
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const langs = navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
  for (const raw of langs) {
    const lower = (raw ?? "").toLowerCase();
    if (lower.startsWith("ar")) return "ar";
    if (lower.startsWith("fr")) return "fr";
    if (lower.startsWith("en")) return "en";
  }
  return "en";
}

export interface Dictionary {
  skipToTree: string;
  relationModeBtn: string;
  addMember: string;
  mobileNavList: string;
  mobileNavCanvas: string;
  mobileNavRelation: string;
  mobileNavAdd: string;
  viewModeFocus: string;
  viewModeMap: string;
  focusParentsLabel: (name: string) => string;
  focusSpouseParentsLabel: (name: string) => string;
  focusSiblingsLabel: (count: number) => string;
  focusChildrenLabel: (count: number) => string;
  focusNoParentsYet: string;
  focusNoChildrenYet: string;
  focusNoSpouseYet: string;
  focusOpenBranch: string;
  focusOnPerson: string;
  focusBackToRoot: string;
  focusJumpToMe: string;
  focusInspectProfile: string;
  focusMarriedTo: (name: string) => string;
  focusAncestryTrailAria: string;
  focusParentsTier: string;
  focusCurrentHousehold: string;
  minimapAria: string;
  addShort: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  themeCycleAria: string;
  languageAria: string;
  activeDimensionLabel: string;
  viaBridge: (name: string) => string;
  searchJumpPlaceholder: string;
  searchJumpAria: string;
  clearSearchAria: string;
  centerOnYou: string;
  zoomOutAria: string;
  zoomInAria: string;
  fitView: string;
  fitViewAria: string;
  expandAll: string;
  collapseBranches: string;
  expandCanvas: string;
  exitFullscreen: string;
  emptyDimensionTitle: string;
  emptyDimensionBody: string;
  genShort: (n: number) => string;
  canvasHint: string;
  canvasRelationHint: string;
  youBadge: string;
  deceasedBadge: string;
  ancestorFallback: string;
  memberFallback: string;
  ageUnlisted: string;
  yearsShort: (n: number) => string;
  bornPrefix: (year: number) => string;
  childrenCount: (n: number) => string;
  childOfHint: (parentName: string) => string;
  // On-Canvas Relation Dock
  relationDockTitle: string;
  relationDockHint: string;
  pickFirstPrompt: string;
  pickSecondPrompt: string;
  slotALabel: string;
  slotBLabel: string;
  searchPersonPlaceholder: string;
  swapPeopleAria: string;
  closeRelationMode: string;
  bloodLineageBadge: string;
  inLawBranchBadge: string;
  spansDimensionsBadge: string;
  // Drawer
  memberProfileLabel: string;
  edit: string;
  closeProfileAria: string;
  yourRelation: (title: string) => string;
  markAsMe: string;
  unmarkAsMe: string;
  ageAndBirth: string;
  profession: string;
  cityAndCountry: string;
  phoneNumber: string;
  notListed: string;
  familyDimensionsTitle: string;
  familyDimensionsDesc: (firstName: string) => string;
  stepIntoDimension: (dimName: string) => string;
  startNewDimensionFrom: (firstName: string) => string;
  newDimensionNameLabel: string;
  newDimensionPlaceholder: string;
  createAndEnter: string;
  cancel: string;
  addRelativeTo: (firstName: string) => string;
  addChild: string;
  addSpouse: string;
  addParent: string;
  addSibling: string;
  immediateFamily: string;
  parents: string;
  spouse: string;
  siblings: string;
  children: string;
  compareWithSomeone: (firstName: string) => string;
  removeMemberFromTree: string;
  confirmRemoveText: (fullName: string) => string;
  confirmRemoval: string;
  keepMember: string;
  // Form Modal
  editMemberTitle: string;
  addMemberTitle: string;
  editMemberSubtitle: string;
  addMemberSubtitle: (dimName: string) => string;
  closeModalAria: string;
  relationRoleLabel: string;
  roleChildOf: string;
  roleSpouseOf: string;
  roleParentOf: string;
  roleSiblingOf: string;
  connectedToLabel: string;
  standaloneOption: string;
  parentBranchLabel: string;
  noParentOption: string;
  firstNameLabel: string;
  lastNameLabel: string;
  genderLabel: string;
  genderFemale: string;
  genderMale: string;
  birthYearLabel: string;
  lateDeceasedLabel: string;
  passingYearLabel: string;
  jobLabel: string;
  phoneLabel: string;
  cityLabel: string;
  countryLabel: string;
  portraitPhotoLabel: string;
  uploadPhoto: string;
  photoUrlPlaceholder: string;
  photoUploadedPlaceholder: string;
  clearPhoto: string;
  saveProfile: string;
  saveMember: string;
  errMissingFirstName: string;
  errInvalidBirthYear: string;
  errPhotoProcess: string;
  // Sync status
  syncLive: string;
  syncSaving: string;
  syncOffline: string;
  syncRefreshAria: string;
  toastSyncError: string;
  // Footer & Backup
  archiveTitle: string;
  archiveDesc: string;
  exportJson: string;
  importJson: string;
  resetFamily: string;
  // Toasts
  toastAdded: (name: string, dimName: string) => string;
  toastSavedEdit: string;
  toastRemoved: (name: string) => string;
  toastSetSelf: (name: string) => string;
  toastCreatedDim: (dimName: string) => string;
  toastExported: string;
  toastImported: string;
  toastInvalidJson: string;
  toastReadJsonErr: string;
  toastResetFamily: string;
  undo: string;
  dismissAria: string;
  seedDimNames: Record<string, { name: string; subtitle: string }>;
}

const EN: Dictionary = {
  skipToTree: "Skip to Family Tree",
  relationModeBtn: "Check Relation",
  addMember: "Add Member",
  mobileNavList: "Focus",
  mobileNavCanvas: "Full Map",
  mobileNavRelation: "Relation",
  mobileNavAdd: "Add",
  viewModeFocus: "Focus View",
  viewModeMap: "Full Map",
  focusParentsLabel: (name) => `${name}'s Parents`,
  focusSpouseParentsLabel: (name) => `${name}'s Parents`,
  focusSiblingsLabel: (count) => `Siblings (${count})`,
  focusChildrenLabel: (count) => `Children (${count})`,
  focusNoParentsYet: "No parents added yet",
  focusNoChildrenYet: "No children recorded yet",
  focusNoSpouseYet: "Add spouse",
  focusOpenBranch: "Open family",
  focusOnPerson: "Focus",
  focusBackToRoot: "Grandparents",
  focusJumpToMe: "Jump to Me",
  focusInspectProfile: "Profile",
  focusMarriedTo: (name) => `Spouse: ${name}`,
  focusAncestryTrailAria: "Lineage navigation path",
  focusParentsTier: "Parents",
  focusCurrentHousehold: "Focused Family",
  minimapAria: "Family tree overview minimap",
  addShort: "Add",
  themeSystem: "Auto",
  themeLight: "Light",
  themeDark: "Dark",
  themeCycleAria: "Switch color theme (Auto, Light, Dark)",
  languageAria: "Choose language",
  activeDimensionLabel: "Active Family Dimension",
  viaBridge: (name) => `via ${name}`,
  searchJumpPlaceholder: "Find relative, city, or job…",
  searchJumpAria: "Search and jump to a family member",
  clearSearchAria: "Clear search",
  centerOnYou: "Me",
  zoomOutAria: "Zoom out",
  zoomInAria: "Zoom in",
  fitView: "Whole Map",
  fitViewAria: "Show the entire family map at once",
  expandAll: "Expand All",
  collapseBranches: "Fold Branches",
  expandCanvas: "Full",
  exitFullscreen: "Exit",
  emptyDimensionTitle: "No family members in this dimension yet.",
  emptyDimensionBody: "Click Add Member above to place your first generation.",
  genShort: (n) => `Gen ${n}`,
  canvasHint:
    "Drag to pan · Scroll to zoom · Click any member to edit or inspect",
  canvasRelationHint:
    "Relation mode active: tap any two people directly on the tree to connect them",
  youBadge: "You",
  deceasedBadge: "Late",
  ancestorFallback: "Deceased",
  memberFallback: "Tap to edit",
  ageUnlisted: "",
  yearsShort: (n) => `${n} yrs`,
  bornPrefix: (y) => `b. ${y}`,
  childrenCount: (n) => `${n} ${n === 1 ? "child" : "children"}`,
  childOfHint: (p) => `Child of ${p}`,
  relationDockTitle: "Check Relation",
  relationDockHint:
    "Tap any two people directly on the tree, or search by name and parent below.",
  pickFirstPrompt: "Tap a person on the tree…",
  pickSecondPrompt: "Now tap a second person on the tree…",
  slotALabel: "Person 1",
  slotBLabel: "Person 2",
  searchPersonPlaceholder: "Type name or parent…",
  swapPeopleAria: "Swap Person 1 and Person 2",
  closeRelationMode: "Done",
  bloodLineageBadge: "Blood Lineage",
  inLawBranchBadge: "In-Law / Other Branch",
  spansDimensionsBadge: "Cross-Dimension",
  memberProfileLabel: "Member Profile",
  edit: "Edit",
  closeProfileAria: "Close member profile",
  yourRelation: (t) => `Your ${t}`,
  markAsMe: "Mark as Me",
  unmarkAsMe: "Remove \"Me\"",
  ageAndBirth: "Age & Birth Year",
  profession: "Profession",
  cityAndCountry: "City & Country",
  phoneNumber: "Phone Number",
  notListed: "Not listed",
  familyDimensionsTitle: "Family Dimensions",
  familyDimensionsDesc: (f) =>
    `Step into ${f}'s other family side or start a new dimension anchored on ${f}.`,
  stepIntoDimension: (d) => `Open ${d}`,
  startNewDimensionFrom: (f) => `Start Family Dimension From ${f}`,
  newDimensionNameLabel: "Dimension Name",
  newDimensionPlaceholder: "e.g., Wife's Family…",
  createAndEnter: "Create & Enter",
  cancel: "Cancel",
  addRelativeTo: (f) => `Add Relative to ${f}`,
  addChild: "Add Child",
  addSpouse: "Add Spouse",
  addParent: "Add Parent",
  addSibling: "Add Sibling",
  immediateFamily: "Immediate Family",
  parents: "Parents",
  spouse: "Spouse",
  siblings: "Siblings",
  children: "Children",
  compareWithSomeone: (f) => `Check ${f}'s Relation on Tree`,
  removeMemberFromTree: "Remove Member",
  confirmRemoveText: (full) =>
    `Remove ${full} and their direct links? You can undo from the notification bar.`,
  confirmRemoval: "Confirm Removal",
  keepMember: "Keep Member",
  editMemberTitle: "Edit Member",
  addMemberTitle: "Add Member",
  editMemberSubtitle: "Update name, photo, phone, age, job, or city.",
  addMemberSubtitle: (d) => `Adding into ${d}`,
  closeModalAria: "Close modal",
  relationRoleLabel: "Relationship Role",
  roleChildOf: "Child of…",
  roleSpouseOf: "Spouse / Partner of…",
  roleParentOf: "Parent of…",
  roleSiblingOf: "Sibling of…",
  connectedToLabel: "Connected To",
  standaloneOption: "Standalone (No link yet)",
  parentBranchLabel: "Parent on Tree",
  noParentOption: "No parent (Root level)",
  firstNameLabel: "First Name *",
  lastNameLabel: "Last Name",
  genderLabel: "Gender",
  genderFemale: "Female",
  genderMale: "Male",
  birthYearLabel: "Birth Year",
  lateDeceasedLabel: "Deceased",
  passingYearLabel: "Passing Year",
  jobLabel: "Job / Profession",
  phoneLabel: "Phone Number",
  cityLabel: "City",
  countryLabel: "Country",
  portraitPhotoLabel: "Photo",
  uploadPhoto: "Upload Photo",
  photoUrlPlaceholder: "Or paste a photo URL…",
  photoUploadedPlaceholder: "Uploaded photo ready…",
  clearPhoto: "Clear",
  saveProfile: "Save Changes",
  saveMember: "Save Member",
  errMissingFirstName: "Enter a first name to save this member.",
  errInvalidBirthYear: "Enter a valid 4-digit birth year between 1700 and 2030.",
  errPhotoProcess:
    "Could not process that image. Try a standard JPG or PNG photo.",
  syncLive: "Shared live",
  syncSaving: "Saving…",
  syncOffline: "Offline",
  syncRefreshAria: "Refresh shared family tree",
  toastSyncError: "Could not save online. Check your connection and try again.",
  archiveTitle: "KinAtlas Family Tree",
  archiveDesc: "Synced live for your whole family. Anyone with the link sees updates automatically.",
  exportJson: "Export JSON",
  importJson: "Import JSON",
  resetFamily: "Reset Template",
  toastAdded: (n, d) => `Added ${n} to ${d}.`,
  toastSavedEdit: "Saved changes.",
  toastRemoved: (n) => `Removed ${n}.`,
  toastSetSelf: (n) => `Set ${n} as "You".`,
  toastCreatedDim: (d) => `Created "${d}" family dimension.`,
  toastExported: "Exported family tree backup.",
  toastImported: "Imported family tree.",
  toastInvalidJson: "Invalid JSON file.",
  toastReadJsonErr: "Could not read that JSON file.",
  toastResetFamily: "Reset to your family template.",
  undo: "Undo",
  dismissAria: "Dismiss notification",
  seedDimNames: {
    "dim-family": {
      name: "My Family",
      subtitle: "Grandparents, 8 Uncles (2 deceased), 2 Aunts (1 deceased) & 22 Grandchildren",
    },
  },
};

const FR: Dictionary = {
  skipToTree: "Aller à l'arbre familial",
  relationModeBtn: "Lien de parenté",
  addMember: "Ajouter",
  mobileNavList: "Focus",
  mobileNavCanvas: "Carte",
  mobileNavRelation: "Parenté",
  mobileNavAdd: "Ajouter",
  viewModeFocus: "Vue Focus",
  viewModeMap: "Carte globale",
  focusParentsLabel: (name) => `Parents de ${name}`,
  focusSpouseParentsLabel: (name) => `Parents de ${name}`,
  focusSiblingsLabel: (count) => `Frères et sœurs (${count})`,
  focusChildrenLabel: (count) => `Enfants (${count})`,
  focusNoParentsYet: "Aucun parent ajouté",
  focusNoChildrenYet: "Aucun enfant enregistré",
  focusNoSpouseYet: "Ajouter conjoint(e)",
  focusOpenBranch: "Ouvrir la famille",
  focusOnPerson: "Centrer",
  focusBackToRoot: "Grands-parents",
  focusJumpToMe: "Aller à Moi",
  focusInspectProfile: "Fiche",
  focusMarriedTo: (name) => `Conjoint(e) : ${name}`,
  focusAncestryTrailAria: "Chemin généalogique",
  focusParentsTier: "Parents",
  focusCurrentHousehold: "Foyer affiché",
  minimapAria: "Aperçu global de l'arbre",
  addShort: "Ajouter",
  themeSystem: "Auto",
  themeLight: "Clair",
  themeDark: "Sombre",
  themeCycleAria: "Changer le thème (Auto, Clair, Sombre)",
  languageAria: "Choisir la langue",
  activeDimensionLabel: "Branche familiale active",
  viaBridge: (name) => `via ${name}`,
  searchJumpPlaceholder: "Chercher un proche, ville, métier…",
  searchJumpAria: "Rechercher et centrer sur un membre",
  clearSearchAria: "Effacer la recherche",
  centerOnYou: "Moi",
  zoomOutAria: "Dézoomer",
  zoomInAria: "Zoomer",
  fitView: "Toute la carte",
  fitViewAria: "Afficher toute la carte de la famille",
  expandAll: "Tout ouvrir",
  collapseBranches: "Replier",
  expandCanvas: "Plein",
  exitFullscreen: "Quitter",
  emptyDimensionTitle: "Aucun membre dans cette branche.",
  emptyDimensionBody: "Cliquez sur Ajouter pour commencer.",
  genShort: (n) => `Gén. ${n}`,
  canvasHint:
    "Glisser pour déplacer · Molette pour zoomer · Cliquer un membre pour modifier",
  canvasRelationHint:
    "Mode parenté actif : touchez deux personnes sur l'arbre pour voir leur lien",
  youBadge: "Moi",
  deceasedBadge: "Feu(e)",
  ancestorFallback: "Décédé(e)",
  memberFallback: "Cliquer pour éditer",
  ageUnlisted: "",
  yearsShort: (n) => `${n} ans`,
  bornPrefix: (y) => `né(e) ${y}`,
  childrenCount: (n) => `${n} ${n === 1 ? "enfant" : "enfants"}`,
  childOfHint: (p) => `Enfant de ${p}`,
  relationDockTitle: "Lien de parenté",
  relationDockHint:
    "Touchez deux personnes directement sur l'arbre ou recherchez par nom et parent.",
  pickFirstPrompt: "Touchez une personne sur l'arbre…",
  pickSecondPrompt: "Touchez une deuxième personne sur l'arbre…",
  slotALabel: "Personne 1",
  slotBLabel: "Personne 2",
  searchPersonPlaceholder: "Nom ou parent…",
  swapPeopleAria: "Inverser les deux personnes",
  closeRelationMode: "Fermer",
  bloodLineageBadge: "Lien de sang",
  inLawBranchBadge: "Par alliance / Autre branche",
  spansDimensionsBadge: "Multi-branches",
  memberProfileLabel: "Fiche du membre",
  edit: "Modifier",
  closeProfileAria: "Fermer la fiche",
  yourRelation: (t) => `Votre ${t.toLowerCase()}`,
  markAsMe: "Définir comme Moi",
  unmarkAsMe: "Retirer « Moi »",
  ageAndBirth: "Âge & Naissance",
  profession: "Profession",
  cityAndCountry: "Ville & Pays",
  phoneNumber: "Téléphone",
  notListed: "Non renseigné",
  familyDimensionsTitle: "Dimensions familiales",
  familyDimensionsDesc: (f) =>
    `Accédez à l'autre famille de ${f} ou créez une nouvelle branche depuis ${f}.`,
  stepIntoDimension: (d) => `Ouvrir ${d}`,
  startNewDimensionFrom: (f) => `Créer une branche depuis ${f}`,
  newDimensionNameLabel: "Nom de la branche",
  newDimensionPlaceholder: "ex. Famille de l'épouse…",
  createAndEnter: "Créer et ouvrir",
  cancel: "Annuler",
  addRelativeTo: (f) => `Ajouter un proche à ${f}`,
  addChild: "Ajouter enfant",
  addSpouse: "Ajouter conjoint(e)",
  addParent: "Ajouter parent",
  addSibling: "Ajouter frère/sœur",
  immediateFamily: "Famille proche",
  parents: "Parents",
  spouse: "Conjoint(e)",
  siblings: "Frères et sœurs",
  children: "Enfants",
  compareWithSomeone: (f) => `Voir le lien de ${f} sur l'arbre`,
  removeMemberFromTree: "Supprimer",
  confirmRemoveText: (full) =>
    `Retirer ${full} et ses liens directs ? Annulable depuis la notification.`,
  confirmRemoval: "Confirmer",
  keepMember: "Conserver",
  editMemberTitle: "Modifier le membre",
  addMemberTitle: "Ajouter un membre",
  editMemberSubtitle: "Mettez à jour le nom, la photo, le téléphone, l'âge ou la ville.",
  addMemberSubtitle: (d) => `Ajout dans ${d}`,
  closeModalAria: "Fermer la fenêtre",
  relationRoleLabel: "Lien de parenté",
  roleChildOf: "Enfant de…",
  roleSpouseOf: "Conjoint(e) de…",
  roleParentOf: "Parent de…",
  roleSiblingOf: "Frère / Sœur de…",
  connectedToLabel: "Relié à",
  standaloneOption: "Indépendant (sans lien)",
  parentBranchLabel: "Parent dans l'arbre",
  noParentOption: "Aucun parent (Racine)",
  firstNameLabel: "Prénom *",
  lastNameLabel: "Nom de famille",
  genderLabel: "Genre",
  genderFemale: "Femme",
  genderMale: "Homme",
  birthYearLabel: "Année de naissance",
  lateDeceasedLabel: "Décédé(e)",
  passingYearLabel: "Année de décès",
  jobLabel: "Métier / Profession",
  phoneLabel: "Numéro de téléphone",
  cityLabel: "Ville",
  countryLabel: "Pays",
  portraitPhotoLabel: "Photo",
  uploadPhoto: "Importer",
  photoUrlPlaceholder: "Ou collez l'URL d'une photo…",
  photoUploadedPlaceholder: "Photo prête…",
  clearPhoto: "Effacer",
  saveProfile: "Enregistrer",
  saveMember: "Ajouter",
  errMissingFirstName: "Entrez un prénom.",
  errInvalidBirthYear: "Entrez une année valide entre 1700 et 2030.",
  errPhotoProcess: "Impossible de lire cette image.",
  syncLive: "Partagé en direct",
  syncSaving: "Enregistrement…",
  syncOffline: "Hors ligne",
  syncRefreshAria: "Actualiser l'arbre partagé",
  toastSyncError: "Impossible d'enregistrer en ligne. Vérifiez votre connexion.",
  archiveTitle: "Arbre familial KinAtlas",
  archiveDesc: "Synchronisé en direct pour toute la famille. Tous les ajouts apparaissent sur chaque téléphone.",
  exportJson: "Exporter JSON",
  importJson: "Importer JSON",
  resetFamily: "Réinitialiser",
  toastAdded: (n, d) => `${n} ajouté(e) à ${d}.`,
  toastSavedEdit: "Modifications enregistrées.",
  toastRemoved: (n) => `${n} retiré(e).`,
  toastSetSelf: (n) => `${n} défini(e) comme « Moi ».`,
  toastCreatedDim: (d) => `Branche « ${d} » créée.`,
  toastExported: "Sauvegarde JSON exportée.",
  toastImported: "Arbre importé.",
  toastInvalidJson: "Fichier JSON invalide.",
  toastReadJsonErr: "Impossible de lire ce fichier JSON.",
  toastResetFamily: "Modèle familial réinitialisé.",
  undo: "Annuler",
  dismissAria: "Fermer",
  seedDimNames: {
    "dim-family": {
      name: "Ma Famille",
      subtitle: "Grands-parents, 8 oncles (2 décédés), 2 tantes (1 décédée) et 22 petits-enfants",
    },
  },
};

const AR: Dictionary = {
  skipToTree: "الانتقال إلى شجرة العائلة",
  relationModeBtn: "صلة القرابة",
  addMember: "إضافة فرد",
  mobileNavList: "التركيز",
  mobileNavCanvas: "الخريطة",
  mobileNavRelation: "القرابة",
  mobileNavAdd: "إضافة",
  viewModeFocus: "عرض التركيز",
  viewModeMap: "الخريطة الكاملة",
  focusParentsLabel: (name) => `والدا ${name}`,
  focusSpouseParentsLabel: (name) => `والدا ${name}`,
  focusSiblingsLabel: (count) => `الإخوة والأخوات (${count})`,
  focusChildrenLabel: (count) => `الأبناء (${count})`,
  focusNoParentsYet: "لم يُضف الوالدان بعد",
  focusNoChildrenYet: "لم يُسجّل أبناء بعد",
  focusNoSpouseYet: "إضافة زوج/زوجة",
  focusOpenBranch: "فتح الأسرة",
  focusOnPerson: "تركيز",
  focusBackToRoot: "الأجداد",
  focusJumpToMe: "الانتقال إليّ",
  focusInspectProfile: "الملف",
  focusMarriedTo: (name) => `الزوج/الزوجة: ${name}`,
  focusAncestryTrailAria: "مسار النسب",
  focusParentsTier: "الوالدان",
  focusCurrentHousehold: "الأسرة الحالية",
  minimapAria: "خريطة مصغرة للشجرة",
  addShort: "إضافة",
  themeSystem: "تلقائي",
  themeLight: "فاتح",
  themeDark: "داكن",
  themeCycleAria: "تغيير المظهر (تلقائي، فاتح، داكن)",
  languageAria: "اختر اللغة",
  activeDimensionLabel: "فرع العائلة الحالي",
  viaBridge: (name) => `عبر ${name}`,
  searchJumpPlaceholder: "ابحث عن قريب، مدينة، أو مهنة…",
  searchJumpAria: "البحث والانتقال إلى فرد في العائلة",
  clearSearchAria: "مسح البحث",
  centerOnYou: "أنا",
  zoomOutAria: "تصغير",
  zoomInAria: "تكبير",
  fitView: "كامل الخريطة",
  fitViewAria: "عرض كامل خريطة العائلة مرة واحدة",
  expandAll: "فتح الكل",
  collapseBranches: "طيّ الفروع",
  expandCanvas: "ملء",
  exitFullscreen: "إنهاء",
  emptyDimensionTitle: "لا يوجد أفراد في هذا الفرع بعد.",
  emptyDimensionBody: "اضغط على إضافة فرد بالأعلى للبدء.",
  genShort: (n) => `الجيل ${n}`,
  canvasHint:
    "اسحب للتحريك · مرّر للتكبير · اضغط على أي فرد للتعديل أو العرض",
  canvasRelationHint:
    "وضع صلة القرابة نشط: اضغط على أي شخصين مباشرة في الشجرة لمعرفة صلتهما",
  youBadge: "أنا",
  deceasedBadge: "متوفى",
  ancestorFallback: "رحمه الله",
  memberFallback: "اضغط للتعديل",
  ageUnlisted: "",
  yearsShort: (n) => `${n} سنة`,
  bornPrefix: (y) => `مواليد ${y}`,
  childrenCount: (n) => (n === 1 ? "ابن واحد" : n === 2 ? "ابنان" : `${n} أبناء`),
  childOfHint: (p) => `ابن/ابنة ${p}`,
  relationDockTitle: "اكتشف صلة القرابة",
  relationDockHint:
    "اضغط مباشرة على أي شخصين في الشجرة، أو ابحث بالاسم واسم الأب أدناه.",
  pickFirstPrompt: "اختر شخصاً من الشجرة…",
  pickSecondPrompt: "الآن اختر الشخص الثاني من الشجرة…",
  slotALabel: "الشخص 1",
  slotBLabel: "الشخص 2",
  searchPersonPlaceholder: "اكتب الاسم أو الأب…",
  swapPeopleAria: "تبديل الشخصين",
  closeRelationMode: "إغلاق",
  bloodLineageBadge: "قرابة نسب",
  inLawBranchBadge: "مصاهرة / فرع آخر",
  spansDimensionsBadge: "عبر الفروع",
  memberProfileLabel: "ملف الفرد",
  edit: "تعديل",
  closeProfileAria: "إغلاق الملف",
  yourRelation: (t) => `قرابته لك: ${t}`,
  markAsMe: "تحديد كـ «أنا»",
  unmarkAsMe: "إزالة «أنا»",
  ageAndBirth: "العمر وسنة الميلاد",
  profession: "المهنة",
  cityAndCountry: "المدينة والدولة",
  phoneNumber: "رقم الهاتف",
  notListed: "غير مسجل",
  familyDimensionsTitle: "الأبعاد والفروع العائلية",
  familyDimensionsDesc: (f) =>
    `انتقل إلى عائلة ${f} الأخرى أو أنشئ بُعداً عائلياً جديداً يبدأ من ${f}.`,
  stepIntoDimension: (d) => `الدخول إلى ${d}`,
  startNewDimensionFrom: (f) => `بدء فرع عائلي من ${f}`,
  newDimensionNameLabel: "اسم البُعد العائلي",
  newDimensionPlaceholder: "مثال: عائلة الزوجة…",
  createAndEnter: "إنشاء ودخول",
  cancel: "إلغاء",
  addRelativeTo: (f) => `إضافة قريب لـ ${f}`,
  addChild: "إضافة ابن/ابنة",
  addSpouse: "إضافة زوج/زوجة",
  addParent: "إضافة أب/أم",
  addSibling: "إضافة أخ/أخت",
  immediateFamily: "الأسرة المباشرة",
  parents: "الوالدان",
  spouse: "الزوج / الزوجة",
  siblings: "الإخوة والأخوات",
  children: "الأبناء",
  compareWithSomeone: (f) => `قارن صلة ${f} على الشجرة`,
  removeMemberFromTree: "حذف الفرد",
  confirmRemoveText: (full) =>
    `حذف ${full} وروابطه المباشرة؟ يمكنك التراجع من الإشعار.`,
  confirmRemoval: "تأكيد الحذف",
  keepMember: "الإبقاء",
  editMemberTitle: "تعديل البيانات",
  addMemberTitle: "إضافة فرد للعائلة",
  editMemberSubtitle: "تحديث الاسم أو الصورة أو الهاتف أو العمر أو المدينة.",
  addMemberSubtitle: (d) => `الإضافة داخل ${d}`,
  closeModalAria: "إغلاق النافذة",
  relationRoleLabel: "صلة الإضافة",
  roleChildOf: "ابن / ابنة لـ…",
  roleSpouseOf: "زوج / زوجة لـ…",
  roleParentOf: "أب / أم لـ…",
  roleSiblingOf: "أخ / أخت لـ…",
  connectedToLabel: "مرتبط بـ",
  standaloneOption: "مستقل (بدون ربط)",
  parentBranchLabel: "الأب / الأم في الشجرة",
  noParentOption: "بدون أب/أم (جذر)",
  firstNameLabel: "الاسم الأول *",
  lastNameLabel: "اللقب",
  genderLabel: "الجنس",
  genderFemale: "أنثى",
  genderMale: "ذكر",
  birthYearLabel: "سنة الميلاد",
  lateDeceasedLabel: "متوفى",
  passingYearLabel: "سنة الوفاة",
  jobLabel: "المهنة / العمل",
  phoneLabel: "رقم الهاتف",
  cityLabel: "المدينة",
  countryLabel: "الدولة",
  portraitPhotoLabel: "الصورة",
  uploadPhoto: "رفع صورة",
  photoUrlPlaceholder: "أو الصق رابط الصورة…",
  photoUploadedPlaceholder: "الصورة جاهزة…",
  clearPhoto: "مسح",
  saveProfile: "حفظ التعديلات",
  saveMember: "حفظ الفرد",
  errMissingFirstName: "يرجى إدخال الاسم الأول.",
  errInvalidBirthYear: "أدخل سنة ميلاد صحيحة بين 1700 و 2030.",
  errPhotoProcess: "تعذر قراءة الصورة.",
  syncLive: "مُزامَن للعائلة",
  syncSaving: "جارٍ الحفظ…",
  syncOffline: "غير متصل",
  syncRefreshAria: "تحديث شجرة العائلة",
  toastSyncError: "تعذر الحفظ على الإنترنت. تحقق من اتصالك وحاول مجدداً.",
  archiveTitle: "شجرة العائلة KinAtlas",
  archiveDesc: "متزامن مباشرة لجميع أفراد العائلة. أي شخص يضيف فرداً يظهر فوراً لدى الجميع.",
  exportJson: "تصدير JSON",
  importJson: "استيراد JSON",
  resetFamily: "إعادة القالب",
  toastAdded: (n, d) => `تمت إضافة ${n} إلى ${d}.`,
  toastSavedEdit: "تم حفظ التعديلات.",
  toastRemoved: (n) => `تم حذف ${n}.`,
  toastSetSelf: (n) => `تم تعيين ${n} كـ «أنا».`,
  toastCreatedDim: (d) => `تم إنشاء فرع «${d}».`,
  toastExported: "تم تصدير النسخة الاحتياطية.",
  toastImported: "تم استيراد الشجرة.",
  toastInvalidJson: "ملف JSON غير صالح.",
  toastReadJsonErr: "تعذر قراءة ملف JSON.",
  toastResetFamily: "تمت إعادة قالب العائلة.",
  undo: "تراجع",
  dismissAria: "إغلاق",
  seedDimNames: {
    "dim-family": {
      name: "عائلتي",
      subtitle: "الجدّان، 8 أعمام (2 متوفيان)، عمّتان (1 متوفاة) و 22 حفيداً",
    },
  },
};

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: EN,
  fr: FR,
  ar: AR,
};

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? EN;
}

export function getLocalizedDimension(
  dim: { id: string; name: string; subtitle: string },
  locale: Locale
): { name: string; subtitle: string } {
  const override = DICTIONARIES[locale]?.seedDimNames[dim.id];
  if (override) return override;
  return { name: dim.name, subtitle: dim.subtitle };
}
