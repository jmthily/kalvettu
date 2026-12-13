/** Shared liturgical texts (தேவாரம், தோத்திரப் பாடல்கள், …). */
export type HymnLibraryCategory =
  | 'thevaram'
  | 'thiruvasagam'
  | 'panchapuranam'
  | 'vinayagarThuthi'
  | 'vinayagarAgaval'
  | 'thiruvasagamSivapuranam'
  | 'thirumurugatruppadai'
  | 'sakalakalavalliMalai'
  | 'skanthaSashtiKavasam'
  | 'general';

export type HymnLibraryStatus =
  | 'approved'
  | 'pending_new'
  | 'pending_edit'
  | 'rejected';

export interface HymnLibraryItem {
  hymnId: string;
  category: HymnLibraryCategory;
  title: string;
  tamilTitle?: string;
  text: string;
  status: HymnLibraryStatus;
  /** For pending_edit: approved hymn this proposal would replace. */
  targetHymnId?: string;
  proposedByEmail: string;
  proposedAt: string;
  approvedByEmail?: string;
  approvedAt?: string;
  memorialId?: string;
  memorialName?: string;
  note?: string;
  updatedAt: string;
}

export const HYMN_LIBRARY_CURATOR_EMAIL_DEFAULT =
  'maithily.jenosan@gmail.com';
