import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { Player } from '../store/game.store';

@Component({
  selector: 'app-tank-hud',
  imports: [UpperCasePipe],
  templateUrl: './tank-hud.html',
  styleUrl: './tank-hud.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TankHud {
  readonly player = input.required<Player>();
}
