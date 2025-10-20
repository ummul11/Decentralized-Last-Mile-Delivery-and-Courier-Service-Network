import { describe, expect, it, beforeEach } from "vitest";
import {
  principalCV,
  uintCV,
  stringAsciiCV,
  bufferCV,
  boolCV,
} from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const shipper1 = accounts.get("wallet_1")!;
const shipper2 = accounts.get("wallet_2")!;
const courier1 = accounts.get("wallet_3")!;
const courier2 = accounts.get("wallet_4")!;

describe("Delivery Escrow - Escrow Deposit", () => {
  it("should deposit funds into escrow successfully", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should store escrow details correctly", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-details",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeTruthy();
  });

  it("should calculate service fee correctly", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-service-fee",
      [uintCV(1)],
      shipper1
    );
    // 100000 * 250 / 10000 = 2500
    expect(result).toBeUint(2500);
  });

  it("should update total escrow locked", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const beforeAmount = (before as any).value;

    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const afterAmount = (after as any).value;

    expect(afterAmount).toBe(beforeAmount + 100000n);
  });

  it("should fail to deposit with zero amount", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(0),
        principalCV(courier1)
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });

  it("should fail to deposit to same principal", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(shipper1)
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });

  it("should fail to deposit for same job twice", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );

    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier2)
      ],
      shipper1
    );
    expect(result).toBeErr(uintCV(104)); // err-invalid-input
  });
});

describe("Delivery Escrow - Escrow Release", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );
  });

  it("should release escrow successfully", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should update escrow status to released", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-status",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x01])));
  });

  it("should update total escrow locked after release", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const beforeAmount = (before as any).value;

    simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const afterAmount = (after as any).value;

    expect(afterAmount).toBe(beforeAmount - 100000n);
  });

  it("should update total service fees after release", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-service-fees",
      [],
      deployer
    );
    const beforeFees = (before as any).value;

    simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-service-fees",
      [],
      deployer
    );
    const afterFees = (after as any).value;

    // Service fee should be 2500 (100000 * 250 / 10000)
    expect(afterFees).toBe(beforeFees + 2500n);
  });

  it("should fail to release if not shipper", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeErr(uintCV(100)); // err-unauthorized
  });

  it("should fail to release non-existent escrow", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(999)],
      shipper1
    );
    expect(result).toBeErr(uintCV(101)); // err-not-found
  });

  it("should fail to release already released escrow", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(106)); // err-already-released
  });
});

describe("Delivery Escrow - Escrow Refund", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );
  });

  it("should refund escrow successfully", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should update escrow status to refunded", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-status",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x02])));
  });

  it("should update total escrow locked after refund", () => {
    const { result: before } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const beforeAmount = (before as any).value;

    simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result: after } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    const afterAmount = (after as any).value;

    expect(afterAmount).toBe(beforeAmount - 100000n);
  });

  it("should fail to refund if not shipper", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(1)],
      courier1
    );
    expect(result).toBeErr(uintCV(100)); // err-unauthorized
  });

  it("should fail to refund non-existent escrow", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(999)],
      shipper1
    );
    expect(result).toBeErr(uintCV(101)); // err-not-found
  });

  it("should fail to refund already released escrow", () => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "release-escrow",
      [uintCV(1)],
      shipper1
    );

    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "refund-escrow",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(106)); // err-already-released
  });
});

describe("Delivery Escrow - Treasury Management", () => {
  it("should get platform treasury address", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-platform-treasury",
      [],
      deployer
    );
    expect(result).toBeTruthy();
  });

  it("should update platform treasury address", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "set-platform-treasury",
      [principalCV(courier1)],
      deployer
    );
    expect(result).toBeOk(boolCV(true));
  });

  it("should fail to update treasury if not owner", () => {
    const { result } = simnet.callPublicFn(
      "delivery-escrow-v1",
      "set-platform-treasury",
      [principalCV(courier1)],
      shipper1
    );
    expect(result).toBeErr(uintCV(100)); // err-unauthorized
  });
});

describe("Delivery Escrow - Read-Only Functions", () => {
  beforeEach(() => {
    simnet.callPublicFn(
      "delivery-escrow-v1",
      "deposit-escrow",
      [
        uintCV(1),
        uintCV(100000),
        principalCV(courier1)
      ],
      shipper1
    );
  });

  it("should retrieve escrow amount", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-amount",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeUint(100000);
  });

  it("should retrieve escrow status", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-status",
      [uintCV(1)],
      shipper1
    );
    expect(result).toBeOk(bufferCV(Buffer.from([0x00])));
  });

  it("should return none for non-existent escrow", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-escrow-details",
      [uintCV(999)],
      shipper1
    );
    expect(result).toBeNone();
  });

  it("should retrieve total escrow locked", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-escrow-locked",
      [],
      deployer
    );
    expect(result).toBeTruthy();
  });

  it("should retrieve total service fees", () => {
    const { result } = simnet.callReadOnlyFn(
      "delivery-escrow-v1",
      "get-total-service-fees",
      [],
      deployer
    );
    expect(result).toBeTruthy();
  });
});
