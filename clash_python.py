import pygame
import sys
import random

# Initialize Pygame
pygame.init()

# Constants
SCREEN_WIDTH = 1000
SCREEN_HEIGHT = 700
FPS = 60

# Colors
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
GRAY = (128, 128, 128)
GREEN = (34, 139, 34)
DARK_GREEN = (0, 100, 0)
BLUE = (50, 50, 255)
YELLOW = (255, 255, 0)
ORANGE = (255, 165, 0)
RED = (180, 0, 0)
GOLD = (255, 215, 0)

# Game settings
TILE_SIZE = 50
GRID_OFFSET_X = 200
GRID_OFFSET_Y = 100

# Fonts
font_small = pygame.font.SysFont("Arial", 18)
font_medium = pygame.font.SysFont("Arial", 24)
font_large = pygame.font.SysFont("Arial", 36)

clock = pygame.time.Clock()


class Building:
    def __init__(self, x, y, width, height, building_type, cost=None):
        self.rect = pygame.Rect(x, y, width, height)
        self.building_type = building_type
        self.cost = cost or {"gold": 0, "elixir": 0}
        self.level = 1
        self.max_level = 5
        self.producing = False
        self.production_time = 0
        self.upgrade_time = 0
        self.is_upgrading = False
        self.completed_time = 0

    def draw(self, surface):
        # Draw building background
        pygame.draw.rect(surface, GRAY, self.rect, border_radius=5)
        pygame.draw.rect(surface, BLACK, self.rect, 3, border_radius=5)

        # Type label
        label = font_small.render(self.building_type, True, BLACK)
        label_rect = label.get_rect(center=(self.rect.centerx, self.rect.top - 20))
        surface.blit(label, label_rect)

        # Level
        level_label = font_small.render(f"Lvl {self.level}", True, BLACK)
        level_rect = level_label.get_rect(center=(self.rect.centerx, self.rect.bottom + 20))
        surface.blit(level_label, level_rect)

        # Cost display
        if self.cost:
            cost_text = f"{self.cost['gold']}G {self.cost['elixir']}E"
            cost_label = font_small.render(cost_text, True, BLACK)
            cost_rect = cost_label.get_rect=(self.rect.midtop)
            # Fix: should be surface.blit(cost_label, cost_rect)
            surface.blit(cost_label, (self.rect.centerx - 50, self.rect.top + 30))

        # Upgrade indicator
        if self.is_upgrading:
            upgrade_label = font_medium.render("UPGRADING", True, RED)
            upgrade_rect = upgrade_label.get_rect(center=self.rect.center)
            surface.blit(upgrade_label, upgrade_rect)


class GoldMine(Building):
    def __init__(self, x, y):
        super().__init__(x, y, TILE_SIZE, TILE_SIZE, "Gold Mine",
                         {"gold": 200, "elixir": 0})
        self.resource_amount = 500
        self.max_resources = 1500
        self.production_rate = 10  # per second

    def update(self, dt):
        if not self.is_upgrading and self.resource_amount < self.max_resources:
            self.resource_amount += self.production_rate * dt / 1000
            if self.resource_amount >= 100:
                self.resource_amount = max(0, self.resource_amount - 100)


class ElixirCollector(Building):
    def __init__(self, x, y):
        super().__init__(x, y, TILE_SIZE, TILE_SIZE, "Elixir Collector",
                         {"gold": 250, "elixir": 0})
        self.resource_amount = 500
        self.max_resources = 1500
        self.production_rate = 8  # per second

    def update(self, dt):
        if not self.is_upgrading and self.resource_amount < self.max_resources:
            self.resource_amount += self.production_rate * dt / 1000
            if self.resource_amount >= 100:
                self.resource_amount = max(0, self.resource_amount - 100)


class BuilderHut(Building):
    def __init__(self, x, y):
        super().__init__(x, y, TILE_SIZE * 2, TILE_SIZE * 2, "Builder's Hut",
                         {"gold": 300, "elixir": 100})
        self.construction_slots = 2
        self.max_slots = 5


class Player:
    def __init__(self):
        self.gold = 2000
        self.elixir = 2000
        self.builder_count = 2
        self.max_builders = 2

    def can_afford(self, cost):
        return self.gold >= cost["gold"] and self.elixir >= cost["elixir"]

    def spend_resources(self, cost):
        self.gold = max(0, self.gold - cost["gold"])
        self.elixir = max(0, self.elixir - cost["elixir"])


def draw_grid(surface):
    """Draw grid for building placement"""
    for x in range(0, SCREEN_WIDTH, TILE_SIZE):
        pygame.draw.line(surface, (200, 200, 200), (x, 0), (x, SCREEN_HEIGHT))
    for y in range(0, SCREEN_HEIGHT, TILE_SIZE):
        pygame.draw.line(surface, (200, 200, 200), (0, y), (SCREEN_WIDTH, y))


def main():
    screen = pygame.display.set_mode((SCREEN_WIDTH, SCREEN_HEIGHT))
    pygame.display.set_caption("Clash of Clans - Python Edition")
    mouse_pos = (0, 0)
    selected_building = None
    placement_pos = None
    show_placement = False

    player = Player()
    buildings = []

    # Initialize with some starting buildings
    gold_mine = GoldMine(GRID_OFFSET_X, GRID_OFFSET_Y + TILE_SIZE)
    elixir_collector = ElixirCollector(GRID_OFFSET_X + TILE_SIZE, GRID_OFFSET_Y)
    builder_hut = BuilderHut(GRID_OFFSET_X, GRID_OFFSET_Y)

    buildings.extend([gold_mine, elixir_collector, builder_hut])

    # UI Buttons
    building_buttons = [
        {"rect": pygame.Rect(20, 600, 120, 40), "type": "Gold Mine", "cost": {"gold": 200, "elixir": 0}},
        {"rect": pygame.Rect(160, 600, 120, 40), "type": "Elixir Collector", "cost": {"gold": 250, "elixir": 0}},
        {"rect": pygame.Rect(300, 600, 140, 40), "type": "Builder's Hut", "cost": {"gold": 300, "elixir": 100}},
    ]

    running = True
    while running:
        dt = clock.tick(FPS)

        # Event handling
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False

            if event.type == pygame.MOUSEBUTTONDOWN:
                mouse_pos = pygame.mouse.get_pos()

                # Check building buttons
                for btn in building_buttons:
                    if btn["rect"].collidepoint(mouse_pos):
                        selected_building = btn["type"]
                        show_placement = True

                # Place building if selected
                if selected_building and show_placement and event.button == 1:
                    # Grid snap
                    grid_x = (mouse_pos[0] // TILE_SIZE) * TILE_SIZE + GRID_OFFSET_X
                    grid_y = (mouse_pos[1] // TILE_SIZE) * TILE_SIZE + GRID_OFFSET_Y

                    # Check if position is valid (within grid area)
                    if (GRID_OFFSET_X <= mouse_pos[0] < GRID_OFFSET_X + 400 and
                            GRID_OFFSET_Y <= mouse_pos[1] < GRID_OFFSET_Y + 300):

                        # Check for overlapping buildings
                        can_place = True
                        for building in buildings:
                            if building.rect.collidepoint(grid_x + TILE_SIZE // 2, grid_y + TILE_SIZE // 2):
                                can_place = False
                                break

                        if can_place:
                            if selected_building == "Gold Mine":
                                new_building = GoldMine(grid_x, grid_y)
                            elif selected_building == "Elixir Collector":
                                new_building = ElixirCollector(grid_x, grid_y)
                            elif selected_building == "Builder's Hut":
                                new_building = BuilderHut(grid_x, grid_y)

                            # Check if player can afford
                            cost = new_building.cost
                            if player.can_afford(cost):
                                player.spend_resources(cost)
                                buildings.append(new_building)

                            selected_building = None
                            show_placement = False

        # Update
        mouse_pos = pygame.mouse.get_pos()

        # Update buildings
        for building in buildings:
            if building.building_type == "Gold Mine":
                building.update(dt)
            elif building.building_type == "Elixir Collector":
                building.update(dt)

        # Determine what building to show for placement
        if selected_building:
            show_placement = True

        # Draw everything
        screen.fill((180, 200, 255))  # Sky blue background

        # Draw grid
        draw_grid(screen)

        # Draw buildings
        for building in buildings:
            building.draw(screen)

        # Draw UI panels - resource display
        # Gold
        gold_label = font_small.render(f"Gold: {player.gold}", True, GOLD)
        screen.blit(gold_label, (20, 20))

        # Elixir
        elixir_label = font_small.render(f"Elixir: {player.elixir}", True, ORANGE)
        screen.blit(elixir_label, (20, 50))

        # Draw building buttons
        for btn in building_buttons:
            pygame.draw.rect(screen, GRAY, btn["rect"], border_radius=5)
            pygame.draw.rect(screen, BLACK, btn["rect"], 2, border_radius=5)
            btn_text = font_small.render(btn["type"], True, BLACK)
            btn_text_rect = btn_text.get_rect(center=btn["rect"].center)
            screen.blit(btn_text, btn_text_rect)

            # Show cost on button
            if btn["cost"]:
                cost_text = f"{btn['cost']['gold']}G/{btn['cost']['elixir']}E"
                cost_label = font_medium.render(cost_text, True, BLACK)
                cost_rect = cost_label.get_rect(bottomright=btn["rect"].bottomright)
                screen.blit(cost_label, cost_rect)

        # Show preview if placing
        if selected_building and show_placement:
            # Draw semi-transparent preview
            preview_rect = pygame.Rect(mouse_pos[0] - 25, mouse_pos[1] - 25, 50, 50)
            pygame.draw.rect(screen, (255, 100, 100, 128), preview_rect, border_radius=5)
            pygame.draw.rect(screen, RED, preview_rect, 3, border_radius=5)

        # Instructions
        inst1 = font_medium.render("Click building buttons to select", True, BLACK)
        inst2 = font_medium.render("Click grid area to place", True, BLACK)
        screen.blit(inst1, (20, 650))
        screen.blit(inst2, (20, 680))

        # FPS counter
        fps_label = font_small.render(f"FPS: {int(clock.get_fps())}", True, BLACK)
        screen.blit(fps_label, (SCREEN_WIDTH - 80, 20))

        pygame.display.flip()

    pygame.quit()
    sys.exit()


if __name__ == "__main__":
    main()