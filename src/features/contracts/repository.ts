import type {
  Contract,
  ContractStatus,
  ParsedCreateContractInput,
  UpdateContractInput,
} from "./schema";

export interface ContractFilter {
  search?: string;
  status?: ContractStatus | "all";
  year?: string;
}

export interface ContractRepository {
  findAll(filter?: ContractFilter): Promise<Contract[]>;
  findById(id: string): Promise<Contract | null>;
  findByCode(contractCode: string): Promise<Contract | null>;
  create(input: ParsedCreateContractInput): Promise<Contract>;
  update(id: string, input: UpdateContractInput): Promise<Contract>;
  adjustItemIssuedCount(
    contractId: string,
    contractItemId: string,
    delta: number,
  ): Promise<void>;
}
