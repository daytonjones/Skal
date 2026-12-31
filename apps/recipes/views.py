# apps/recipes/views.py

import random
import re
from django.urls import reverse_lazy
from django.views.generic import (
    ListView, DetailView, CreateView, UpdateView, DeleteView
)
from django.http import HttpResponseRedirect, Http404
from django.utils.functional import cached_property
from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.contrib.auth.mixins import LoginRequiredMixin
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render

from .models import Recipe, Ingredient, RecipeIngredient
from .forms import RecipeForm, RecipeIngredientFormSet
from apps.pantry.models import PantryItem


PRIMARY_UNITS = {'honey': 'lbs', 'water': 'gal'}
INGREDIENT_TYPES = {
    'honey': Ingredient.TYPE_HONEY,
    'water': Ingredient.TYPE_ADDITIVE,
    'yeast': Ingredient.TYPE_YEAST,
}


def _slot_value(slot, quantity):
    """The form value for a stored quantity, or None if the slot can't hold it."""
    unit = PRIMARY_UNITS.get(slot)
    if unit:
        quantity = re.sub(rf'\s*{unit}\s*$', '', quantity, flags=re.IGNORECASE)
    try:
        return RecipeForm.base_fields[f'{slot}_quantity'].clean(quantity)
    except ValidationError:
        return None


def _primary_rows(recipe):
    """
    Pick the rows shown in the honey/water/yeast fields, by what they are
    rather than by position. Returns {slot: (row, form_value)}; every other
    row belongs in the additional-ingredients formset.
    """
    matchers = {
        'honey': lambda ing: ing.type == Ingredient.TYPE_HONEY,
        'water': lambda ing: re.search(r'\bwater\b', ing.name, re.IGNORECASE),
        'yeast': lambda ing: ing.type == Ingredient.TYPE_YEAST,
    }
    rows = list(
        recipe.recipeingredient_set.select_related('ingredient').order_by('order', 'id')
    )
    slots = {}
    taken = set()
    for slot, matches in matchers.items():
        for row in rows:
            if row.pk in taken or not matches(row.ingredient):
                continue
            value = _slot_value(slot, row.quantity)
            if value is not None:
                slots[slot] = (row, value)
                taken.add(row.pk)
                break
    return slots


def _primary_quantity(slot, value):
    unit = PRIMARY_UNITS.get(slot)
    return f'{value} {unit}' if unit else value


def _primary_ingredient(slot, name):
    ingredient, _ = Ingredient.objects.get_or_create(
        name=name, defaults={'type': INGREDIENT_TYPES[slot]}
    )
    return ingredient


def _renumber(rows):
    for index, row in enumerate(rows):
        row.order = index
    RecipeIngredient.objects.bulk_update(rows, ['order'])


class RecipeListView(LoginRequiredMixin, ListView):
    model = Recipe
    template_name = 'recipes/index.html'
    context_object_name = 'recipes'
    paginate_by = 20

    def get_queryset(self):
        user = self.request.user
        qs = Recipe.objects.filter(
            models.Q(user=user) | models.Q(is_public=True) | models.Q(user__isnull=True)
        ).select_related('user').prefetch_related('recipeingredient_set__ingredient').distinct()
        q = self.request.GET.get('q', '').strip()
        if q:
            qs = qs.filter(name__icontains=q)
        return qs

    def get_context_data(self, **kwargs):
        ctx = super().get_context_data(**kwargs)
        page_items = list(ctx['recipes'])
        ctx['featured'] = random.choice(page_items) if page_items else None
        ctx['q'] = self.request.GET.get('q', '')
        return ctx

    def render_to_response(self, context, **response_kwargs):
        if self.request.headers.get('HX-Request'):
            return render(self.request, 'recipes/partials/recipe_rows.html', context)
        return super().render_to_response(context, **response_kwargs)


class RecipeDetailView(LoginRequiredMixin, DetailView):
    model = Recipe
    template_name = 'recipes/detail.html'
    context_object_name = 'recipe'

    def get_queryset(self):
        user = self.request.user
        return Recipe.objects.filter(
            models.Q(user=user) | models.Q(is_public=True) | models.Q(user__isnull=True)
        )

    def get_context_data(self, **kwargs):
        data = super().get_context_data(**kwargs)
        data['ingredients'] = (
            self.object.recipeingredient_set.select_related('ingredient').order_by('order')
        )
        data['pantry_ids'] = set(
            PantryItem.objects
            .filter(user=self.request.user)
            .values_list('ingredient_id', flat=True)
        )
        return data


class RecipeCreateView(LoginRequiredMixin, CreateView):
    model = Recipe
    form_class = RecipeForm
    template_name = 'recipes/form.html'
    success_url = reverse_lazy('recipes:index')

    def get_context_data(self, **kwargs):
        self.object = getattr(self, 'object', None)
        data = super().get_context_data(**kwargs)

        data['ingredient_formset'] = (
            kwargs.get('ingredient_formset')
            or (RecipeIngredientFormSet(self.request.POST)
                if self.request.POST else RecipeIngredientFormSet())
        )

        honey_qs = Ingredient.objects.filter(
            type=Ingredient.TYPE_HONEY
        ).values_list('name', flat=True)
        water_qs = Ingredient.objects.filter(
            name__icontains='Water'
        ).values_list('name', flat=True)
        yeast_qs = Ingredient.objects.filter(
            type=Ingredient.TYPE_YEAST
        ).values_list('name', flat=True)

        data['all_honey'] = honey_qs
        data['all_water'] = water_qs
        data['all_yeast'] = yeast_qs

        data['all_ingredients'] = Ingredient.objects \
            .exclude(name__in=list(honey_qs) + list(water_qs) + list(yeast_qs)) \
            .values_list('name', flat=True)

        return data

    def post(self, request, *args, **kwargs):
        form = self.get_form()
        formset = RecipeIngredientFormSet(request.POST)
        if form.is_valid() and formset.is_valid():
            return self._save_and_redirect(form, formset)
        return self.render_to_response(
            self.get_context_data(form=form, ingredient_formset=formset)
        )

    @transaction.atomic
    def _save_and_redirect(self, form, formset):
        self.object = form.save(commit=False)
        self.object.user = self.request.user
        self.object.save()

        primaries = [
            RecipeIngredient.objects.create(
                recipe=self.object,
                ingredient=_primary_ingredient(slot, form.cleaned_data[slot]),
                quantity=_primary_quantity(slot, form.cleaned_data[f'{slot}_quantity']),
            )
            for slot in RecipeForm.PRIMARY_SLOTS
        ]

        formset.instance = self.object
        formset.save()
        _renumber(primaries + formset.new_objects)

        messages.success(self.request, f'Recipe "{self.object.name}" created.')
        return HttpResponseRedirect(self.get_success_url())


class RecipeUpdateView(LoginRequiredMixin, UpdateView):
    model = Recipe
    form_class = RecipeForm
    template_name = 'recipes/form.html'

    def get_success_url(self):
        return reverse_lazy('recipes:detail', kwargs={'pk': self.object.pk})

    def get_queryset(self):
        return Recipe.objects.filter(user=self.request.user)

    @cached_property
    def primary_rows(self):
        return _primary_rows(self.object)

    def get_initial(self):
        initial = super().get_initial()
        for slot, (row, value) in self.primary_rows.items():
            initial[slot] = row.ingredient.name
            initial[f'{slot}_quantity'] = value
        return initial

    def get_form_kwargs(self):
        kwargs = super().get_form_kwargs()
        kwargs['optional_slots'] = [
            slot for slot in RecipeForm.PRIMARY_SLOTS if slot not in self.primary_rows
        ]
        return kwargs

    def get_formset(self, data=None):
        primary_pks = [row.pk for row, _ in self.primary_rows.values()]
        return RecipeIngredientFormSet(
            data,
            instance=self.object,
            queryset=self.object.recipeingredient_set
            .exclude(pk__in=primary_pks)
            .order_by('order', 'id'),
        )

    def get_context_data(self, **kwargs):
        data = super().get_context_data(**kwargs)
        if 'ingredient_formset' not in kwargs:
            data['ingredient_formset'] = self.get_formset()

        honey_qs = Ingredient.objects.filter(
            type=Ingredient.TYPE_HONEY
        ).values_list('name', flat=True)
        water_qs = Ingredient.objects.filter(
            name__icontains='Water'
        ).values_list('name', flat=True)
        yeast_qs = Ingredient.objects.filter(
            type=Ingredient.TYPE_YEAST
        ).values_list('name', flat=True)

        data['all_honey'] = honey_qs
        data['all_water'] = water_qs
        data['all_yeast'] = yeast_qs
        data['all_ingredients'] = Ingredient.objects \
            .exclude(name__in=list(honey_qs) + list(water_qs) + list(yeast_qs)) \
            .values_list('name', flat=True)

        return data

    def post(self, request, *args, **kwargs):
        self.object = self.get_object()
        form = self.get_form()
        formset = self.get_formset(request.POST)
        if form.is_valid() and formset.is_valid():
            self._save(form, formset)
            messages.success(self.request, f'Recipe "{self.object.name}" updated.')
            return HttpResponseRedirect(self.get_success_url())
        return self.render_to_response(
            self.get_context_data(form=form, ingredient_formset=formset)
        )

    @transaction.atomic
    def _save(self, form, formset):
        self.object = form.save()
        primaries = self._save_primary_ingredients(form)
        formset.instance = self.object
        formset.save()

        placed = {row.pk for row in primaries + formset.new_objects}
        extras = self.object.recipeingredient_set.exclude(pk__in=placed).order_by('order', 'id')
        _renumber(primaries + list(extras) + formset.new_objects)

    def _save_primary_ingredients(self, form):
        cd = form.cleaned_data
        primaries = []
        for slot in RecipeForm.PRIMARY_SLOTS:
            quantity_field = f'{slot}_quantity'
            if slot in self.primary_rows:
                row, _ = self.primary_rows[slot]
                # Only rewrite what was edited, so stored text is preserved.
                if slot in form.changed_data:
                    row.ingredient = _primary_ingredient(slot, cd[slot])
                if quantity_field in form.changed_data:
                    row.quantity = _primary_quantity(slot, cd[quantity_field])
                row.save()
            elif cd[slot]:
                row = RecipeIngredient.objects.create(
                    recipe=self.object,
                    ingredient=_primary_ingredient(slot, cd[slot]),
                    quantity=_primary_quantity(slot, cd[quantity_field]),
                )
            else:
                continue
            primaries.append(row)
        return primaries


class RecipeDeleteView(LoginRequiredMixin, DeleteView):
    model = Recipe
    template_name = 'recipes/recipe_confirm_delete.html'
    success_url = reverse_lazy('recipes:index')

    def get_queryset(self):
        return Recipe.objects.filter(user=self.request.user)

    def delete(self, request, *args, **kwargs):
        recipe = self.get_object()
        messages.success(request, f'Recipe "{recipe.name}" deleted.')
        return super().delete(request, *args, **kwargs)


@login_required
def toggle_visibility(request, pk):
    recipe = get_object_or_404(Recipe, pk=pk, user=request.user)
    recipe.is_public = not recipe.is_public
    recipe.save()
    state = 'public' if recipe.is_public else 'private'
    messages.success(request, f'"{recipe.name}" is now {state}.')
    return redirect('recipes:detail', pk=pk)


@login_required
def clone_recipe(request, pk):
    if request.method != 'POST':
        return redirect('recipes:index')

    original = get_object_or_404(Recipe, pk=pk)

    # Only allow cloning own recipes, public recipes, or seeded (user=None) recipes
    if (original.user != request.user
            and not original.is_public
            and original.user is not None):
        raise Http404

    new_recipe = Recipe.objects.create(
        user=request.user,
        name=f'Copy of {original.name}',
        batch_size=original.batch_size,
        instructions=original.instructions,
        is_public=False,
    )
    for ri in original.recipeingredient_set.order_by('order'):
        RecipeIngredient.objects.create(
            recipe=new_recipe,
            ingredient=ri.ingredient,
            quantity=ri.quantity,
            order=ri.order,
        )
    messages.success(request, f'Recipe cloned as "{new_recipe.name}". Edit it below or start a batch.')
    return redirect('recipes:detail', pk=new_recipe.pk)

