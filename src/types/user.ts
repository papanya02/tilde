export interface UserRecord {
  name: string;
  uid: number;
  gid: number;
  gecos: string;
  home: string;
  shell: string;
}

export interface GroupRecord {
  name: string;
  gid: number;
  members: string[];
}

export interface Identity {
  name: string;
  uid: number;
  gid: number;
  groupNames: string[];
}
