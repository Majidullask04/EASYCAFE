import { Injectable } from '@nestjs/common'
import { FeeModel } from '@prisma/client'

@Injectable()
export class FeeService {
  calculate(subtotal: number, feeAmount: number, feeModel: FeeModel, isActive = true) {
    const fee = isActive && feeModel === FeeModel.CUSTOMER_FACED ? feeAmount : 0
    return { subtotal, cafeFlowFee: fee, feeModel, total: subtotal + fee }
  }
}
